const crypto = require('node:crypto');
const pool = require('../config/db');
const secrets = require('./sandbox');
const {wrap, reject, transaction} = require('../services/club');
const code = 'club_gateway';
const lottery = new Set(['wingo','trx','k3','5d','moto']);
const base = () => (process.env.GAME_GATEWAY_URL || '').trim().replace(/\/+$/, '');
const origins = () => (process.env.GAME_LAUNCH_ORIGINS || '').split(',').map(s=>s.trim()).filter(Boolean);
function trusted(url) {
  const parsed = new URL(url);
  return parsed.protocol === 'https:' && !parsed.username && !parsed.password && origins().includes(parsed.origin);
}
function ready() {
  try {
    const url = new URL(base());
    return url.protocol==='https:' && !url.username && !url.password && !url.search && !url.hash &&
      origins().length > 0 && origins().every(trusted) && secrets.configured();
  } catch { return false; }
}
async function provider() {
  const [[row]] = await pool.query("SELECT status,api_base_url,credentials_enc FROM game_providers WHERE code=? AND mode='live'",[code]);
  return row;
}
function keyFor(row) {
  if (!ready() || row?.api_base_url !== base() || !row.credentials_enc) return null;
  const bytes=Buffer.from(row.credentials_enc,'base64');
  const cipher=crypto.createDecipheriv('aes-256-gcm',Buffer.from(process.env.PROVIDER_KEY_BASE64,'base64'),bytes.subarray(0,12));
  cipher.setAAD(Buffer.from(code));
  cipher.setAuthTag(bytes.subarray(12,28));
  return Buffer.concat([cipher.update(bytes.subarray(28)),cipher.final()]).toString();
}
async function request(key,path,body) {
  const response=await fetch(base()+path,{
    method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(6000),
    headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:body?JSON.stringify(body):undefined
  });
  if(!response.ok)throw Error('Gateway unavailable');
  return response.json();
}
let cache;
async function catalogue(row,force=false) {
  if (!force && cache?.expires>Date.now() && cache.key===row.credentials_enc && cache.url===base()) return cache.games;
  const key=keyFor(row);
  if(!key)throw Error('Missing gateway configuration');
  const result=await request(key,'/games');
  if(!Array.isArray(result.games))throw Error('Invalid catalogue');
  const games=new Map();
  for(const g of result.games) {
    if(typeof g?.code!=='string'||!/^[-a-z0-9_]{1,80}$/.test(g.code)||lottery.has(g.code)||g.enabled===false)continue;
    games.set(g.code,{id:String(g.id??g.code),title:typeof g.title==='string'?g.title.slice(0,100):''});
  }
  cache={key:row.credentials_enc,url:base(),games,expires:Date.now()+30000};
  return games;
}
const enabled = row => process.env.REAL_MONEY_ENABLED==='true' && row?.status==='active' && ready() && row.api_base_url===base() && !!row.credentials_enc;
async function available(onFailure=new Map()) {
  if(!ready()||process.env.REAL_MONEY_ENABLED!=='true')return new Map();
  try {
    const row=await provider();
    if(enabled(row))return await catalogue(row);
  } catch { return onFailure; }
  return new Map();
}
function admin(api,can) {
  api.get('/deposit-prompt',can('providers.manage'),wrap(async(req,res)=>{
    const [[row]]=await pool.query("SELECT setting_value FROM site_settings WHERE setting_key='games.depositPrompt'");
    res.set('Cache-Control','no-store').json({enabled:String(row?.setting_value)==='true'});
  }));
  api.put('/deposit-prompt',can('providers.manage'),wrap(async(req,res)=>{
    if(req.admin.readOnly)reject(403,'Read only.');
    const value=req.body?.enabled;
    if(typeof value!=='boolean')reject(400,'Choose on or off.');
    await pool.query(`INSERT INTO site_settings(setting_key,setting_value,updated_by)
      VALUES('games.depositPrompt',?,?) ON DUPLICATE KEY UPDATE
      setting_value=VALUES(setting_value),updated_by=VALUES(updated_by)`,[JSON.stringify(value),req.admin.id]);
    res.json({enabled:value});
  }));
  api.get('/gateway',can('providers.manage'),wrap(async(req,res)=>{
    const row=await provider();
    res.set('Cache-Control','no-store').json({ready:ready(),configured:!!row?.credentials_enc&&row.api_base_url===base(),
      active:row?.status==='active',enabled:enabled(row)});
  }));
  api.put('/gateway',can('providers.manage'),wrap(async(req,res)=>{
    if(req.admin.readOnly)reject(403,'Read only.');
    const {secret,active}=req.body||{};
    if(typeof active!=='boolean'||(secret!==undefined&&(typeof secret!=='string'||!/^[!-~]{8,2048}$/.test(secret))))
      reject(400,'Invalid API key or status.');
    const row=await provider();
    if(!row && secret){
      const [[existing]]=await pool.query('SELECT id FROM game_providers WHERE code=?',[code]);
      if(existing)reject(409,'Gateway provider code is reserved.');
    }
    let count;
    if(active||secret){
      if(!ready())reject(409,'Configure the gateway URL, launch origins and encryption key on the server.');
      const candidate=secret?{api_base_url:base(),credentials_enc:secrets.encrypt(secret,code)}:row;
      try { count=(await catalogue(candidate,true)).size; }
      catch { reject(502,'Connection test failed. Check API key and gateway configuration.'); }
      if(!count)reject(409,'No supported games returned.');
    }
    await transaction(async db=>{
      if(secret) {
        const encrypted=secrets.encrypt(secret,code);
        await db.query(`INSERT INTO game_providers(code,name,mode,status,api_base_url,credentials_enc,last_health_at)
          VALUES(?,'Game gateway','live',?,?,?,NOW()) ON DUPLICATE KEY UPDATE
          api_base_url=VALUES(api_base_url),credentials_enc=VALUES(credentials_enc),status=VALUES(status),last_health_at=NOW()`,
          [code,active?'active':'inactive',base(),encrypted]);
      } else {
        await db.query("UPDATE game_providers SET status=? WHERE code=? AND mode='live'",[active?'active':'inactive',code]);
      }
      await db.query("INSERT INTO audit_logs(actor_type,actor_id,action,entity_id) VALUES('admin',?,'provider.gateway',?)",[req.admin.id,code]);
    });
    cache=null;
    res.json({saved:true,count});
  }));
}
const launch=wrap(async(req,res)=>{
  res.set('Cache-Control','no-store');
  const slug=req.body?.code;
  if(req.user.viewer||typeof slug!=='string'||lottery.has(slug))reject(403,'Game unavailable.');
  const [[game]]=await pool.query(`SELECT g.id FROM games g JOIN game_categories c ON c.id=g.category_id
    JOIN game_providers p ON p.id=g.provider_id WHERE p.code='internal' AND p.status='active'
    AND c.is_active=1 AND c.code<>'lottery' AND g.status='active' AND g.code=?`,[slug]);
  if(!game)reject(404,'Game unavailable.');
  const row=await provider();
  if(!enabled(row))reject(503,'Game unavailable.');
  let url;
  try {
    const entry=(await catalogue(row)).get(slug);
    if(!entry)throw Error();
    const result=await request(keyFor(row),'/launch',{gameId:entry.id,playerId:String(req.user.sub),currency:'INR'});
    if(typeof result.url!=='string'||!trusted(result.url))throw Error();
    url=result.url;
  } catch { reject(503,'Game unavailable. Please try again later.'); }
  return res.json({url});
});
module.exports={admin,available,launch};
