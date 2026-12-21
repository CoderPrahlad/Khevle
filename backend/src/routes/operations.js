const express=require('express');
const bcrypt=require('bcryptjs');
const Joi=require('joi');
const pool=require('../../config/db');
const {wrap,transaction,validate,reject}=require('../../services/club');
const permissions=['reports.view','users.view','users.manage','games.manage','providers.manage','records.view','records.review','withdrawals.view','withdrawals.manage','announcements.manage','bonuses.manage','audit.view','support.manage','site.manage'];
const id=Joi.number().integer().positive().required();
const text=max=>Joi.string().trim().max(max).required();
const query=async(sql,args)=>(await pool.query(sql,args))[0];
const audit=(db,req,action,target,data={})=>db.query(
  "INSERT INTO audit_logs(actor_type,actor_id,action,entity_id,new_value) VALUES('admin',?,?,?,?)",
  [req.admin.id,action,target,JSON.stringify(data)]);
const owner=(req,res,next)=>req.admin.role==='super_admin'?next():res.status(403).json({error:'Owner only'});
module.exports=can=>{
  const router=express.Router();
  router.get('/overview',can('reports.view'),wrap(async(req,res)=>{
    const days=validate(Joi.number().valid(7,14,30,90).required(),req.query.days||7);
    const [[{today}]]=await pool.query("SELECT DATE_FORMAT(CONVERT_TZ(UTC_TIMESTAMP(),'+00:00','+05:30'),'%Y-%m-%d') today");
    const first=Date.parse(today)-(days-1)*86400000;
    const since=new Date(new Date(first).toISOString().slice(0,10)+'T00:00:00+05:30');
    const [metrics]=await query(`SELECT COUNT(*) users,COALESCE(SUM(status='active'),0) active,
      COALESCE(SUM(status='blocked'),0) blocked,COALESCE(SUM(created_at>=?),0) joined FROM users WHERE status<>'closed'`,[since]);
    const [catalog]=await query(`SELECT COUNT(*) games,COALESCE(SUM(g.status='active' AND c.is_active AND p.status='active' AND p.mode='sandbox' AND p.code='internal'),0) enabled
      FROM games g JOIN game_categories c ON c.id=g.category_id JOIN game_providers p ON p.id=g.provider_id`);
    const [records]=await query(`SELECT COALESCE(SUM(status='approved'),0) approved,COALESCE(SUM(status='pending'),0) pending,
      COALESCE(SUM(status='rejected'),0) rejected FROM manual_payment_requests`);
    const [support]=await query(`SELECT COUNT(*) tickets FROM audit_logs t WHERE t.action='club.support' AND NOT EXISTS
      (SELECT 1 FROM audit_logs r WHERE r.action='ticket.reply' AND r.entity_id=t.id)`);
    const [providers]=await query("SELECT COUNT(*) connected FROM game_providers WHERE mode='sandbox' AND status='active' AND code='internal' AND last_health_at IS NOT NULL");
    const timeline=await query(`SELECT DATE_FORMAT(CONVERT_TZ(created_at,'+00:00','+05:30'),'%Y-%m-%d') day,COUNT(*) registrations FROM users
      WHERE created_at>=? GROUP BY day ORDER BY day`,[since]);
    const payments=await query(`SELECT DATE_FORMAT(CONVERT_TZ(created_at,'+00:00','+05:30'),'%Y-%m-%d') day,COUNT(*) records,SUM(status='approved') verified
      FROM manual_payment_requests WHERE created_at>=? GROUP BY day ORDER BY day`,[since]);
    const recent=await require('./recentActivity')(since);
    const jobs=await query('SELECT name,status,last_run,last_success,error_code,failures FROM club_jobs');

    const series=Array.from({length:days},(_,i)=>{
      const day=new Date(first+i*86400000).toISOString().slice(0,10);
      return {day,registrations:0,records:0,verified:0,...timeline.find(x=>x.day===day),...payments.find(x=>x.day===day)};
    });
    const financials = await require('./dashboardStats')(query,today);
    res.json({financials,metrics:{...metrics,...catalog,disabled:catalog.games-catalog.enabled,...providers,...records,...support},
      series,recent,jobs,uptime:Math.floor(process.uptime()),api:'Online',database:'Online'});
  }));
  router.get('/members/:id',can('users.view'),wrap(async(req,res)=>{
    const uid=validate(id,req.params.id);
    const [profile]=await query('SELECT public_id,nickname,status,mobile,created_at,last_login_at FROM users WHERE id=?',[uid]);
    if(!profile)reject(404,'Member not found.');
    const logins=await query('SELECT created_at,success FROM login_history WHERE user_id=? ORDER BY id DESC LIMIT 40',[uid]);
    const practice=await query('SELECT g.title,s.started_at FROM game_sessions s JOIN games g ON g.id=s.game_id WHERE s.user_id=? ORDER BY s.id DESC LIMIT 50',[uid]);
    const predictions=await query('SELECT game,submitted_at,closes_at,choice,correct FROM demo_picks WHERE user_id=? ORDER BY id DESC LIMIT 50',[uid]);
    const tickets=await query("SELECT id,created_at FROM audit_logs WHERE action='club.support' AND actor_id=? ORDER BY id DESC LIMIT 30",[uid]);
    const records=req.permissions.some(p=>p==='*'||p==='records.view')?
      await query('SELECT id,amount,status,created_at FROM manual_payment_requests WHERE user_id=? ORDER BY id DESC LIMIT 100',[uid]):undefined;
    res.json({profile,logins,practice,predictions,tickets,records});
  }));
  router.post('/members/:id/password',owner,wrap(async(req,res)=>{
    const uid=validate(id,req.params.id);
    const {error,value}=Joi.object({
      newPassword:Joi.string().min(8).max(64).required(),
      confirmPassword:Joi.string().valid(Joi.ref('newPassword')).required()
    }).required().validate(req.body,{convert:false});
    if(error||!value.newPassword.trim()||bcrypt.truncates(value.newPassword)){
      reject(400,'Enter matching passwords of 8–64 characters, up to 72 UTF-8 bytes.');
    }
    const hash=await bcrypt.hash(value.newPassword,12);
    await transaction(async db=>{
      const [[member]]=await db.query(
        "SELECT id FROM users WHERE id=? AND status IN ('active','blocked') FOR UPDATE",[uid]);
      if(!member)reject(404,'Member unavailable.');
      const [[link]]=await db.query('SELECT admin_id FROM club_viewers WHERE user_id=? FOR UPDATE',[uid]);
      if(link){
        // Shared logins use the viewer credential and session version, never the member placeholder.
        if(value.newPassword.length<12)reject(400,'Linked viewer passwords require at least 12 characters.');
        const [[viewer]]=await db.query(
          `SELECT a.id FROM admins a JOIN admin_roles r ON r.id=a.role_id
           LEFT JOIN admin_profiles p ON p.admin_id=a.id
           WHERE a.id=? AND r.name='club_viewer' AND p.deleted_at IS NULL FOR UPDATE`,[link.admin_id]);
        if(!viewer)reject(409,'Linked viewer unavailable.');
        await db.query('UPDATE admins SET password_hash=?,session_version=session_version+1 WHERE id=?',[hash,viewer.id]);
        await db.query('DELETE FROM admin_sessions WHERE admin_id=?',[viewer.id]);
      }else{
        await db.query('UPDATE users SET password_hash=? WHERE id=?',[hash,uid]);
      }
      await db.query('UPDATE user_sessions SET revoked_at=NOW() WHERE user_id=? AND revoked_at IS NULL',[uid]);
      await audit(db,req,'user.password_changed',uid,link?{viewerId:link.admin_id}:{});
      await db.query(
        'INSERT INTO notifications(user_id,title,body) VALUES(?,?,?)',
        [uid,'Password changed','A Super Admin changed your password and signed you out of all sessions. If you did not request this, contact support immediately.']);
    });
    res.set('Cache-Control','no-store').json({success:true});
  }));
  router.post('/members/:id/session',can('users.manage'),wrap(async(req,res)=>{
    const uid=validate(id,req.params.id);
    const {reset}=validate(Joi.object({reset:Joi.boolean().required()}),req.body);
    await transaction(async db=>{
      const [[u]]=await db.query('SELECT id FROM users WHERE id=? FOR UPDATE',[uid]);
      if(!u)reject(404,'Member not found.');
      await db.query('UPDATE user_sessions SET revoked_at=NOW() WHERE user_id=? AND revoked_at IS NULL',[uid]);
      if(reset)await db.query("INSERT INTO notifications(user_id,title,body) VALUES(?,'Security notice','Use Forgot password on the sign in page to change your password. Never share your OTP.')",[uid]);
      await audit(db,req,reset?'user.reset_advised':'user.revoke',uid);
    });
    res.json({revoked:true});
  }));
  router.get('/notifications',can('announcements.manage'),wrap(async(req,res)=>{
    const items=await query(`SELECT n.id,n.title,n.body,n.created_at,u.public_id
      FROM audit_logs l JOIN notifications n ON n.id=l.entity_id
      LEFT JOIN users u ON u.id=n.user_id
      WHERE l.actor_type='admin' AND l.action='notification.send'
      ORDER BY l.id DESC LIMIT 50`);
    res.json({items});
  }));
  router.post('/notify',can('announcements.manage'),wrap(async(req,res)=>{
    const {public_id,title,body}=validate(Joi.object({public_id:Joi.string().alphanum().max(10).allow(''),title:text(140),body:text(1500)}),req.body);
    await transaction(async db=>{
      let uid=null;
      if(public_id){
        const [[u]]=await db.query('SELECT id FROM users WHERE public_id=?',[public_id]);
        if(!u)reject(404,'Member not found.');
        uid=u.id;
      }
      const [n]=await db.query('INSERT INTO notifications(user_id,title,body) VALUES(?,?,?)',[uid,title,body]);
      await audit(db,req,'notification.send',n.insertId,{uid});
    });
    res.json({sent:true});
  }));
  router.post('/members/:id/coins',owner,wrap(async(req,res)=>{
    const uid=validate(id,req.params.id);
    const {action,amount,reason,key}=validate(Joi.object({
      action:Joi.string().valid('add','subtract').required(),
      amount:Joi.number().integer().min(1).max(1000000).required(),
      reason:text(150),key:Joi.string().uuid().required()
    }),req.body);
    const result=await transaction(async db=>{
      const [[user]]=await db.query("SELECT id FROM users WHERE id=? AND status IN ('active','blocked') FOR UPDATE",[uid]);
      if(!user)reject(404,'Member unavailable.');
      let entry;
      try{
        entry=await require('../../services/ledger').postToLedger(db,{
          userId:uid,bucket:'bonus',type:'adjustment',direction:action==='add'?'credit':'debit',
          amount,note:reason,adminId:req.admin.id,idempotencyKey:'demo:'+req.admin.id+':'+uid+':'+key
        });
      }catch(err){
        if(err.message==='Insufficient balance')reject(409,'Insufficient demo coins.');
        throw err;
      }
      if(!entry.duplicate)await audit(db,req,'demo.'+action,uid,{reason,amount,txn:entry.txnId});
      return entry;
    });
    res.json({demoBalance:result.balanceAfter});
  }));
  router.delete('/members/:id/account',owner,wrap(async(req,res)=>{
    const uid=validate(id,req.params.id);
    const {reason}=validate(Joi.object({reason:text(150)}),req.body);
    await transaction(async db=>{
      const [[viewer]]=await db.query('SELECT admin_id FROM club_viewers WHERE user_id=? FOR UPDATE',[uid]);
      if(viewer)reject(409,'Delete linked viewer access from Administrators.');
      const [row]=await db.query("UPDATE users SET status='closed',block_reason=? WHERE id=? AND status IN ('active','blocked')",[reason,uid]);
      if(!row.affectedRows)reject(409,'Account unavailable.');
      await db.query('UPDATE user_sessions SET revoked_at=NOW() WHERE user_id=? AND revoked_at IS NULL',[uid]);
      await audit(db,req,'user.close',uid,{reason});
    });
    res.json({closed:true});
  }));
  require('./viewers')(router,owner);
  router.get('/team',(req,res,next)=>req.admin.readOnly?next():owner(req,res,next),wrap(async(req,res)=>{
    const admins=await query('SELECT a.id,a.name,a.email,a.role_id,a.status,a.created_at,a.last_login_at FROM admins a LEFT JOIN admin_profiles p ON a.id=p.admin_id WHERE p.deleted_at IS NULL ORDER BY a.id');
    const roles=await query('SELECT id,name,label FROM admin_roles ORDER BY id');
    const grants=await query('SELECT role_id,permission FROM admin_permissions');
    res.json({admins,roles,permissions,grants});
  }));
  router.put('/roles',owner,wrap(async(req,res)=>{
    const {role,grants}=validate(Joi.object({role:id,grants:Joi.array().items(Joi.string().valid(...permissions)).unique().required()}),req.body);
    await transaction(async db=>{
      const [[r]]=await db.query("SELECT id FROM admin_roles WHERE id=? AND name NOT IN ('super_admin','club_viewer') FOR UPDATE",[role]);
      if(!r)reject(403,'This role has fixed permissions.');
      await db.query("DELETE FROM admin_permissions WHERE role_id=? AND permission IN (?)",[role,permissions]);
      if(grants.length)await db.query('INSERT INTO admin_permissions(role_id,permission) VALUES ?',[grants.map(g=>[role,g])]);
      await audit(db,req,'permissions.update',role,{grants});
    });
    res.json({saved:true});
  }));
  router.put('/team',owner,wrap(async(req,res)=>{
    const data=validate(Joi.object({id:id.optional(),name:text(90),email:Joi.string().email().max(190).required(),
      role_id:id,status:Joi.string().valid('active','disabled').required(),password:Joi.string().min(12).max(64)}),req.body);
    const {password,id:adminId,...fields}=data;
    if(!adminId&&!password)reject(400,'A strong initial password is required.');
    if(adminId===req.admin.id)reject(403,'Cannot edit your own access.');
    if(password)fields.password_hash=await bcrypt.hash(password,12);
    await transaction(async db=>{
      const [[role]]=await db.query("SELECT id FROM admin_roles WHERE id=? AND name NOT IN ('super_admin','club_viewer')",[fields.role_id]);
      if(!role)reject(403,'Choose an editable staff role.');
      if(adminId){
        const [[old]]=await db.query("SELECT a.id FROM admins a JOIN admin_roles r ON a.role_id=r.id WHERE a.id=? AND r.name NOT IN ('super_admin','club_viewer') FOR UPDATE",[adminId]);
        if(!old)reject(403,'This account is protected.');
        await db.query('UPDATE admins SET ?,session_version=session_version+1 WHERE id=?',[fields,adminId]);
      }
      const target=adminId||(await db.query('INSERT INTO admins SET ?',fields))[0].insertId;
      await audit(db,req,'admin.save',target,{role:fields.role_id,status:fields.status});
    });
    res.json({saved:true});
  }));
  return router;
};
