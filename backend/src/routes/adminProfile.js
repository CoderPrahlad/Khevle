const router=require('express').Router();
const bcrypt=require('bcryptjs');
const Joi=require('joi');
const pool=require('../../config/db');
const {wrap,transaction,reject,validate}=require('../../services/club');

router.get('/',wrap(async(req,res)=>{
  const [[profile]]=await pool.query(`SELECT a.name,a.email,a.last_login_at,p.mobile,p.photo
    FROM admins a LEFT JOIN admin_profiles p ON p.admin_id=a.id WHERE a.id=?`,[req.admin.id]);
  const [sessions]=await pool.query(`SELECT s.id,s.device,s.started_at,s.expires_at FROM admin_sessions s
    JOIN admins a ON a.id=s.admin_id WHERE s.admin_id=? AND s.version=a.session_version
    AND s.expires_at>UTC_TIMESTAMP() ORDER BY s.started_at DESC`,[req.admin.id]);
  res.json({...profile,sessions:sessions.map(s=>({...s,current:s.id===req.sid}))});
}));
router.use((req,res,next)=>req.admin.role==='super_admin'?next():res.sendStatus(403));
const audit=(db,id,event)=>db.query("INSERT INTO audit_logs(actor_type,actor_id,action) VALUES('admin',?,?)",[id,event]);
router.delete('/sessions/:id',wrap(async(req,res)=>{
  const sid=validate(Joi.string().uuid(),req.params.id);
  if(sid===req.sid)reject(400,'Use Logout for this session.');
  await transaction(async db=>{
    const [r]=await db.query('DELETE FROM admin_sessions WHERE admin_id=? AND id=?',[req.admin.id,sid]);
    if(!r.affectedRows)reject(404,'Session not found.');
    await audit(db,req.admin.id,'session.revoke');
  });
  res.json({ok:true});
}));
const changeLimit=require('express-rate-limit')({
  windowMs:15*60*1000,max:5,skipSuccessfulRequests:true,
  keyGenerator:req=>String(req.admin.id),
  message:{error:'Too many failed attempts. Try again in 15 minutes.'}
});
function checkCode(code){
  const expected=process.env.ADMIN_CHANGE_CODE;
  if(!/^\d{4}$/.test(expected||''))reject(503,'Admin change code is not configured.');
  if(typeof code!=='string'||!/^\d{4}$/.test(code)||
    !require('node:crypto').timingSafeEqual(Buffer.from(code),Buffer.from(expected)))
    reject(403,'Enter the correct admin change code.');
}
router.put('/',changeLimit,wrap(async(req,res)=>{
  const {name,email,mobile,image,changeCode}=validate(Joi.object({
    changeCode:Joi.string().max(4).allow(''),
    name:Joi.string().trim().min(2).max(100).required(),
    email:Joi.string().trim().lowercase().email({tlds:{allow:false}}).max(190).required(),
    mobile:Joi.string().pattern(/^\+?[0-9]{7,15}$/).allow(''),
    image:Joi.string().base64().max(960000)
  }),req.body);
  let photo=null;
  if(image){
    try{
      const source=require('sharp')(Buffer.from(image,'base64'),{limitInputPixels:16000000});
      if(!['png','jpeg','webp'].includes((await source.metadata()).format))throw Error();
      photo='data:image/webp;base64,'+(await source.rotate().resize(128,128).webp().toBuffer()).toString('base64');
    }catch{reject(400,'Invalid profile photo.');}
  }
  const id=req.admin.id;
  await transaction(async db=>{
    const [[row]]=await db.query('SELECT email FROM admins WHERE id=? FOR UPDATE',[id]);
    if(email!==row.email)checkCode(changeCode);
    await db.query('UPDATE admins SET name=?,email=? WHERE id=?',[name,email,id]);
    await db.query(`INSERT INTO admin_profiles(admin_id,mobile,photo) VALUES(?,?,?)
      ON DUPLICATE KEY UPDATE mobile=?,photo=COALESCE(?,photo)`,[id,mobile||null,photo,mobile||null,photo]);
    await audit(db,id,'profile.update');
  });
  res.json({ok:true});
}));
router.put('/password',changeLimit,wrap(async(req,res)=>{
  const {current,password,changeCode}=validate(Joi.object({
    changeCode:Joi.string().max(4).required(),
    current:Joi.string().max(256).required(),password:Joi.string().min(12).max(64).required(),
    confirm:Joi.string().valid(Joi.ref('password')).required().messages({'any.only':'Passwords must match.'})
  }),req.body);
  checkCode(changeCode);
  if(Buffer.byteLength(password)>72 || current===password)reject(400,'Choose a different password of at most 72 bytes.');
  const id=req.admin.id;
  await transaction(async db=>{
    const [[row]]=await db.query('SELECT password_hash FROM admins WHERE id=? FOR UPDATE',[id]);
    if(!await bcrypt.compare(current,row.password_hash))reject(400,'Incorrect current password.');
    await db.query('UPDATE admins SET password_hash=?,session_version=session_version+1 WHERE id=?',[await bcrypt.hash(password,12),id]);
    await db.query('DELETE FROM admin_sessions WHERE admin_id=?',[id]);
    await audit(db,id,'password.change');
  });
  res.json({ok:true});
}));
module.exports=router;
