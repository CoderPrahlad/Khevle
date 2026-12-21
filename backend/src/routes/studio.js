const router=require('express').Router;
const Joi=require('joi');
const crypto=require('crypto');
const sharp=require('sharp');
const pool=require('../../config/db');
const {wrap,reject,transaction,validate}=require('../../services/club');
const sandbox=require('../../providers/sandbox');
const image=Joi.string().max(255).pattern(/^(?:https:\/\/[^\s@]+|\/api\/games\/media\/[a-f0-9]{64})$/).allow('');
const color=Joi.string().pattern(/^#[0-9A-Fa-f]{6}$/);
const text=Joi.string().trim().max(4000).allow('');
const upload=Joi.string().pattern(/^\/api\/games\/media\/[a-f0-9]{64}$/).allow('');
const groups={
  splash:{image:upload,enabled:Joi.boolean(),frequency:Joi.string().valid('load','session','once')},
  bannerArt:{slots:upload,lottery:upload,popular:upload,original:upload,mini:upload,sports:upload,welcome:upload,invite:upload},
  site:{title:Joi.string().trim().max(60),logo:image,favicon:image,support:text,social:Joi.string().uri({scheme:['https']}).max(250).allow(''),terms:text,privacy:text,maintenance:text},
  theme:{accent:color,panel:color,background:color},
  adminTheme:{accent:color,panel:color,background:color},
  promotions:{headline:text,description:text,art:image},
  activities:{headline:text,description:text,art:image},
  vip:{headline:text,description:text,art:image}
};
const publicRouter=router();
const publicRead=require('../../services/publicRead');
publicRouter.get('/site',wrap(publicRead(async()=>{
  const [[rows],[[link]]]=await Promise.all([
    pool.query('SELECT setting_key,setting_value FROM site_settings WHERE is_sensitive=0 AND setting_key IN (?)',[Object.keys(groups).map(k=>'club.'+k)]),
    pool.query("SELECT setting_value FROM support_settings WHERE setting_key='telegram_url' LIMIT 1")
  ]);
  const settings=Object.fromEntries(rows.map(r=>[r.setting_key.slice(5),JSON.parse(r.setting_value)]));
  const telegram=link?.setting_value||'';
  if(/^https?:\/\/(www\.)?(t\.me|telegram\.me)\//i.test(telegram))settings.telegramUrl=telegram.replace(/^http:/i,'https:');
  return settings;
})));
publicRouter.get('/media/:hash',wrap(async(req,res)=>{
  if(!/^[a-f0-9]{64}$/.test(req.params.hash))return res.sendStatus(404);
  const [[file]]=await pool.query('SELECT image FROM club_media WHERE hash=?',[req.params.hash]);
  if(!file)return res.sendStatus(404);
  res.set('Cache-Control','public,max-age=3600').type('image/webp').send(file.image);
}));
const log=(db,req,action,key)=>db.query("INSERT INTO audit_logs(actor_type,actor_id,action,entity_id) VALUES('admin',?,?,?)",[req.admin.id,action,key]);
function studio(can){
  const api=router();
  api.use('/hzura-sandbox',require('../../providers/hzuraSandbox')(can));
  require('../../providers/gateway').admin(api,can);
  api.put('/pages/:key',wrap(async(req,res)=>{
    const {key}=req.params;
    if(!Object.hasOwn(groups,key))reject(404,'Unknown setting');
    const homeArt=['splash','bannerArt'].includes(key);
    const permission=homeArt?'announcements.manage':['theme','adminTheme','site'].includes(key)?'site.manage':'bonuses.manage';
    if(!req.permissions.some(p=>p==='*'||p===permission))reject(403,'No permission');
    const page=validate(Joi.object(groups[key]).min(1),req.body);
    await transaction(async db=>{
      if(homeArt || key==='site'){
        const images=key==='site'?[page.logo,page.favicon]:Object.values(page);
        for(const path of new Set(images.filter(v=>typeof v==='string' && v.startsWith('/api/games/media/')))){
          const [[file]]=await db.query('SELECT hash FROM club_media WHERE hash=? FOR UPDATE',[path.split('/').pop()]);
          if(!file)reject(400,'Upload this image before publishing.');
        }
      }
      const update=(homeArt || key==='site')?'JSON_MERGE_PATCH(setting_value,VALUES(setting_value))':'VALUES(setting_value)';
      await db.query('INSERT INTO site_settings(setting_key,setting_value,updated_by) VALUES(?,?,?) ON DUPLICATE KEY UPDATE setting_value='+update+',updated_by=VALUES(updated_by)',['club.'+key,JSON.stringify(page),req.admin.id]);
      await log(db,req,'page.save',key);
    });
    res.json({saved:true});
  }));
  const media=(req,res,next)=>req.admin.readOnly||req.permissions.some(p=>['*','site.manage','games.manage','announcements.manage','providers.manage','bonuses.manage'].includes(p))?next():res.status(403).json({error:'Permission denied'});
  api.get('/media',media,wrap(async(req,res)=>{
    const [items]=await pool.query('SELECT hash,created_at FROM club_media ORDER BY created_at DESC LIMIT 150');
    res.json({items});
  }));
  api.post('/media',media,wrap(async(req,res)=>{
    const {data}=validate(Joi.object({data:Joi.string().base64().max(980000).required()}),req.body);
    const raw=Buffer.from(data,'base64');
    if(!['89504e47','ffd8ff','52494646'].some(s=>raw.subarray(0,4).toString('hex').startsWith(s)))reject(400,'Use a PNG, JPEG or WebP image.');
    let bytes;
    try{
      const source=sharp(raw,{limitInputPixels:12000000,failOn:'warning'});
      const meta=await source.metadata();
      if(!['png','jpeg','webp'].includes(meta.format)||meta.pages>1)throw Error();
      bytes=await source.rotate().resize(1600,1600,{fit:'inside',withoutEnlargement:true}).webp({quality:85}).toBuffer();
    }catch{reject(400,'Invalid image or dimensions above 12 megapixels.');}
    const hash=crypto.createHash('sha256').update(bytes).digest('hex');
    await transaction(async db=>{
      await db.query('INSERT IGNORE INTO club_media(hash,image,uploaded_by) VALUES(?,?,?)',[hash,bytes,req.admin.id]);
      await log(db,req,'image.upload',hash);
    });
    res.status(201).json({url:'/api/games/media/'+hash});
  }));
  api.delete('/media/:hash',can('site.manage'),wrap(async(req,res)=>{
    const hash=validate(Joi.string().pattern(/^[a-f0-9]{64}$/),req.params.hash);
    const path='/api/games/media/'+hash;
    await transaction(async db=>{
      for(const [table,field] of [['games','image_url'],['banners','image_url'],['game_categories','image_url'],['game_providers','config'],['site_settings','setting_value']]){
        const [rows]=await db.query('SELECT 1 FROM '+table+' WHERE '+field+' LIKE ? LIMIT 1 FOR UPDATE',['%'+path+'%']);
        if(rows.length)reject(409,'Replace or clear this image in its content first.');
      }
      const [result]=await db.query('DELETE FROM club_media WHERE hash=?',[hash]);
      if(!result.affectedRows)reject(404,'Image missing.');
      await log(db,req,'image.delete',hash);
    });
    res.json({removed:true});
  }));
  api.get('/providers',can('providers.manage'),wrap(async(req,res)=>{
    const [rows]=await pool.query(`SELECT id,code,name,status,api_base_url,last_health_at,credentials_enc IS NOT NULL AS configured,
      JSON_UNQUOTE(JSON_EXTRACT(config,'$.logo')) logo,JSON_UNQUOTE(JSON_EXTRACT(config,'$.categories')) categories,
      JSON_EXTRACT(config,'$.automatic')+0 automatic,JSON_UNQUOTE(JSON_EXTRACT(config,'$.synced')) synced FROM game_providers WHERE mode='sandbox'`);
    const [logs]=await pool.query("SELECT action,created_at,entity_id FROM audit_logs WHERE action LIKE 'provider.%' ORDER BY id DESC LIMIT 30");
    res.json({providers:rows.map(r=>({...r,supported:sandbox.supported(r.code)})),keyReady:sandbox.configured(),logs});
  }));
  api.put('/providers',can('providers.manage'),wrap(async(req,res)=>{
    const {id,secret,logo,categories,automatic,...fields}=validate(Joi.object({
      id:Joi.number().integer().positive(),name:Joi.string().trim().max(80).required(),code:Joi.string().pattern(/^[a-z0-9_-]{2,40}$/).required(),
      automatic:Joi.boolean(),logo:image,categories:Joi.string().max(300).allow(''),status:Joi.string().valid('active','inactive','maintenance').required(),
      api_base_url:Joi.string().uri({scheme:['https']}).max(255).allow(null),secret:Joi.string().min(8).max(2048)
    }),req.body);
    if(fields.code==='club_gateway')reject(400,'Reserved provider code.');
    if(fields.api_base_url){
      const url=new URL(fields.api_base_url);
      if(url.username||url.password||url.search||url.hash)reject(400,'Use the official base URL without credentials.');
    }
    if(!sandbox.supported(fields.code)&&fields.status==='active')reject(409,'Adapter unavailable.');
    if(fields.code==='internal'&&(secret||fields.api_base_url))reject(400,'The internal adapter uses the local database.');
    if(secret)fields.credentials_enc=sandbox.encrypt(secret,fields.code);
    await transaction(async db=>{
      let config={};
      if(id){
        const [[old]]=await db.query("SELECT config,code FROM game_providers WHERE id=? AND mode='sandbox' FOR UPDATE",[id]);
        if(!old||old.code!==fields.code)reject(400,'Invalid provider code.');
        config=typeof old.config==='string'?JSON.parse(old.config):old.config;
      }
      fields.config=JSON.stringify({...config,logo,categories,automatic:automatic&&sandbox.supported(fields.code)?1:0});
      if(id)await db.query("UPDATE game_providers SET ? WHERE id=?",[fields,id]);
      else await db.query('INSERT INTO game_providers SET ?',{...fields,mode:'sandbox'});
      await log(db,req,'provider.edit',fields.code);
    });
    res.json({saved:true});
  }));
  api.post('/providers/:id/:task',can('providers.manage'),wrap(async(req,res)=>{
    const provider=validate(Joi.number().integer().positive(),req.params.id);
    const {task}=req.params;
    try{
      const result=await transaction(async db=>{
        const [[row]]=await db.query('SELECT id,code,mode FROM game_providers WHERE id=? FOR UPDATE',[provider]);
        if(!row)reject(404,'Provider missing');
        const info=await sandbox.run(db,row,task);
        await log(db,req,'provider.'+task,row.code);
        return info;
      });
      res.json(result);
    }catch(e){await log(pool,req,'provider.error',provider);throw e;}
  }));
  return api;
}
module.exports={studio,publicRouter};
