const crypto=require('crypto');
const catalogue=require('../database/catalogue.json');
const {reject}=require('../services/club');
// Only implemented, reviewed adapters are callable. Never fetch an arbitrary configured URL.
const adapters=new Map([['internal',{
  async test(db){
    const [[row]]=await db.query("SELECT COUNT(*) n FROM games g JOIN game_providers p ON p.id=g.provider_id WHERE p.code='internal' AND p.mode='sandbox'");
    return {ok:true,count:row.n};
  },
  async sync(db,provider){
    const [categories]=await db.query('SELECT id,code FROM game_categories');
    const rows=catalogue.flatMap(([cat,code,name,order])=>{
      const category=categories.find(c=>c.code===cat);
      return category?[[provider.id,category.id,code,name,order,cat==='popular']]:[];
    });
    if(!rows.length)reject(409,'No supported categories.');
    const [saved]=await db.query('INSERT IGNORE INTO games(provider_id,category_id,code,title,sort_order,is_popular) VALUES ?',[rows]);
    return {ok:true,added:saved.affectedRows};
  }
}]]);
const key=()=>Buffer.from(process.env.PROVIDER_KEY_BASE64||'','base64');
const configured=()=>key().length===32;
function encrypt(secret,code){
  if(!configured())reject(503,'Provider encryption key is not configured.');
  const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key(),iv);
  cipher.setAAD(Buffer.from(code));
  const data=Buffer.concat([cipher.update(secret,'utf8'),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),data]).toString('base64');
}
async function run(db,row,task){
  const adapter=adapters.get(row.code);
  if(!adapter||row.mode!=='sandbox'||!['test','sync'].includes(task))reject(409,'Approved sandbox adapter required.');
  const result=await adapter[task](db,row);
  await db.query("UPDATE game_providers SET last_health_at=NOW(),config=JSON_SET(COALESCE(config,'{}'),?,UTC_TIMESTAMP()) WHERE id=?",
    [task==='sync'?'$.synced':'$.tested',row.id]);
  return result;
}
// The provider row is locked for both manual and scheduled synchronizations.
// A restart reads the recorded sync timestamp instead of importing a second time.
async function syncDue(){
  if(process.env.REAL_MONEY_ENABLED!=='false')return;
  const {transaction}=require('../services/club');
  return transaction(async db=>{
    const [[row]]=await db.query(`SELECT id,code,mode FROM game_providers WHERE mode='sandbox'
      AND status='active' AND code='internal' AND JSON_EXTRACT(config,'$.automatic')=1
      AND COALESCE(JSON_UNQUOTE(JSON_EXTRACT(config,'$.synced')),'1970-01-01')<UTC_TIMESTAMP()-INTERVAL 1 DAY FOR UPDATE`);
    if(!row)return;
    const result=await run(db,row,'sync');
    await db.query("INSERT INTO audit_logs(actor_type,action,entity_id) VALUES('system','provider.sync',?)",[row.code]);
    return result;
  });
}
function schedule(){
  async function poll(){
    try{await syncDue();}
    catch(e){
      console.error('Catalogue sync failed',e.code||e.name);
      await require('../config/db').query("INSERT INTO audit_logs(actor_type,action,entity_id) VALUES('system','provider.error','internal')").catch(()=>{});
    }finally{setTimeout(poll,900000).unref();}
  }
  poll();
}
module.exports={schedule,syncDue,run,encrypt,configured,supported:code=>adapters.has(code)};
