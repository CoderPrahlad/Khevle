const express=require('express');
const Joi=require('joi');
const pool=require('../../config/db');
const {wrap,transaction,validate,reject}=require('../../services/club');
const text=max=>Joi.string().trim().max(max).required();
const id=Joi.number().integer().positive();
const flag=Joi.number().integer().valid(0,1).required();
const order=Joi.number().integer().min(0).max(9999).required();
const url=Joi.string().pattern(/^(?:https:\/\/[^\s@]+|\/api\/games\/media\/[a-f0-9]{64})$/).max(255);
const date=Joi.string().isoDate().allow(null).required();
const types={
  banners:{
    permission:'announcements.manage', columns:'id,image_url,link_url,is_active,sort_order,starts_at,ends_at',
    fields:{starts_at:date.optional(),ends_at:date.optional(),image_url:url.required(),link_url:Joi.string().valid('/','/wallet','/activity','/promotion','/account','/game/wingo','/game/k3','/game/5d','/game/trx').required(),sort_order:order,is_active:flag},
  },
  announcements:{
    permission:'announcements.manage',columns:'id,title,body,is_active',fields:{title:text(150),body:text(2000),is_active:flag},
  },
  game_categories:{
    permission:'games.manage',columns:'id,name,code,sort_order,is_active,image_url',
    fields:{image_url:url.allow(null),name:text(80),code:Joi.string().pattern(/^[a-z][a-z0-9_-]{1,39}$/).required(),sort_order:order,is_active:flag},
  },
  games:{
    permission:'games.manage',columns:'id,title,code,category_id,status,sort_order,image_url,is_popular,is_new,featured',
    fields:{code:Joi.string().pattern(/^[a-z0-9]{2,40}$/),is_new:flag.optional(),featured:flag.optional(),title:text(120),category_id:id.required(),status:Joi.string().valid('active','disabled','maintenance').required(),sort_order:order,is_popular:flag,image_url:url.allow(null).required()},
  },
  bonuses:{
    permission:'bonuses.manage',
    columns:"id,code,name,type,amount,is_active,valid_from,valid_to,JSON_UNQUOTE(JSON_EXTRACT(eligibility,'$.description')) AS description",
    fields:{name:text(120),code:Joi.string().pattern(/^[A-Za-z0-9_-]{2,40}$/).required(),type:Joi.string().valid('welcome','daily','weekly','promo','referral').required(),
      amount:Joi.number().integer().min(1).max(10000).required(),description:text(500),is_active:flag,valid_from:date,valid_to:date},
  }
};
module.exports=function content(can){
  const router=express.Router();
  router.get('/',wrap(async(req,res)=>{
    const [permissions]=await pool.query('SELECT p.permission FROM admin_permissions p JOIN admin_roles r ON r.id=p.role_id WHERE r.name=?',[req.admin.role]);
    const allowed=p=>req.admin.readOnly||permissions.some(row=>row.permission==='*'||row.permission===p);
    const data={permissions:permissions.map(p=>p.permission)};
    for(const [table,config] of Object.entries(types)){
      if(req.query.table && req.query.table!==table && !(req.query.table==="games"&&table==="game_categories"))continue;
      if(!allowed(config.permission)) continue;
      const [rows]=await pool.query('SELECT '+config.columns+' FROM '+table+' ORDER BY id DESC');
      data[table]=rows;
    }
    if(allowed('users.view')&&(!req.query.table||['support','sessions','plays'].includes(req.query.table))){
      [data.support]=await pool.query(`SELECT a.id,a.created_at,a.actor_id,u.public_id,EXISTS(SELECT 1 FROM audit_logs b WHERE b.action='ticket.reply' AND b.entity_id=a.id) answered,JSON_UNQUOTE(JSON_EXTRACT(a.new_value,'$.body')) body
        FROM audit_logs a JOIN users u ON u.id=a.actor_id WHERE a.action='club.support' ORDER BY a.id DESC LIMIT 60`);
      [data.plays]=await pool.query(`SELECT u.public_id, p.game, COALESCE(p.submitted_at,FROM_UNIXTIME(p.closes_at/1000)) AS created_at,p.submitted_at IS NULL AS legacy_draw FROM demo_picks p JOIN users u ON p.user_id=u.id
        ORDER BY p.id DESC LIMIT 80`);
      const [practice]=await pool.query(`SELECT u.public_id,g.title game,s.started_at created_at FROM game_sessions s
        JOIN users u ON u.id=s.user_id JOIN games g ON g.id=s.game_id ORDER BY s.id DESC LIMIT 80`);
      data.plays=data.plays.concat(practice).sort((a,b)=>b.created_at-a.created_at).slice(0,80);
      [data.sessions]=await pool.query(`SELECT u.public_id,l.created_at,l.success FROM login_history l JOIN users u ON u.id=l.user_id ORDER BY l.id DESC LIMIT 50`);
    }
    if(allowed('audit.view')&&(!req.query.table||req.query.table==='logs')){
      [data.logs]=await pool.query('SELECT id,created_at,actor_type,actor_id,action,entity_id FROM audit_logs ORDER BY id DESC LIMIT 80');
    }
    data.canReply=!req.admin.readOnly&&(allowed('users.manage')||allowed('support.manage'));
    res.json(data);
  }));
  router.post('/support',wrap(async(req,res)=>{
    if(!req.permissions.some(p=>['*','users.manage','support.manage'].includes(p)))reject(403,'No permission');
    const {ticket,body}=validate(Joi.object({ticket:id.required(),body:text(1000)}),req.body);
    await transaction(async db=>{
      const [[row]]=await db.query("SELECT actor_id FROM audit_logs WHERE action='club.support' AND id=? FOR UPDATE",[ticket]);
      if(!row)reject(404,'Ticket not found');
      const user=row.actor_id;
      await db.query("INSERT INTO notifications(user_id,title,body) VALUES(?,'Club support',?)",[user,body]);
      await db.query("INSERT INTO audit_logs(actor_type,actor_id,action,entity_id) VALUES('admin',?,'ticket.reply',?)",[req.admin.id,ticket]);
    });
    res.json({sent:true});
  }));
  for(const [table,config] of Object.entries(types)) {
    router.put('/'+table,can(config.permission),wrap(async(req,res)=>{
      const {id:rowId,...fields}=validate(Joi.object({id,...config.fields}),req.body);
      if(table==='games'&&!rowId){
        if(!fields.code)reject(400,'Enter a unique lowercase game code.');
        const [[provider]]=await pool.query("SELECT id FROM game_providers WHERE code='internal' AND mode='sandbox'");
        if(!provider)reject(409,'Internal provider unavailable.');
        fields.provider_id=provider.id;
      }
      if(table==='banners'){
        if(fields.starts_at&&fields.ends_at&&Date.parse(fields.starts_at)>=Date.parse(fields.ends_at))reject(400,'End must follow start.');
        for(const field of ['starts_at','ends_at'])if(fields[field])fields[field]=new Date(fields[field]).toISOString().slice(0,19).replace('T',' ');
      }
      if (table==='bonuses'){
        if(process.env.REAL_MONEY_ENABLED!=='false') reject(403,'Demo mode required');
        if(fields.valid_from && fields.valid_to && Date.parse(fields.valid_from)>=Date.parse(fields.valid_to)) reject(400,'End must follow start.');
        if(!rowId && fields.type==='referral') reject(400,'Edit the existing invitation reward.');
        for(const field of ['valid_from','valid_to']) if(fields[field]) fields[field]=new Date(fields[field]).toISOString().slice(0,19).replace('T',' ');
        fields.eligibility=JSON.stringify({description:fields.description});
        delete fields.description;
      }
      if(table==='announcements') fields.created_by=req.admin.id;
      const saved=await transaction(async db=>{
        let old=null;
        if(rowId){
          [[old]]=await db.query('SELECT '+config.columns+' FROM '+table+' WHERE id=? FOR UPDATE',[rowId]);
          if(!old) reject(404,'Record not found.');
          if ((fields.code && fields.code!==old.code) || (fields.type && fields.type!==old.type)) reject(400,'Code and type cannot be changed.');
          await db.query('UPDATE '+table+' SET ? WHERE id=?',[fields,rowId]);
        }
        const key=rowId || (await db.query('INSERT INTO '+table+' SET ?',fields))[0].insertId;
        await db.query(`INSERT INTO audit_logs(actor_type,actor_id,action,entity_type,entity_id,old_value,new_value)
          VALUES('admin',?,'content.save',?,?,?,?)`,[req.admin.id,table,key,JSON.stringify(old),JSON.stringify(fields)]);
        return key;
      });
      res.json({id:saved});
    }));
  }
  return router;
};
