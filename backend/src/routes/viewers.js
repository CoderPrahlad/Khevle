const Joi = require('joi');
const bcrypt = require('bcryptjs');
const {createMember} = require('../../services/members');
const {postToLedger} = require('../../services/ledger');
const {wrap, reject, transaction, validate} = require('../../services/club');

const role = 'club_viewer';
const password = Joi.string().min(12).max(64);
const viewerId = Joi.string().trim().lowercase().pattern(/^[a-z][a-z0-9_-]{3,14}$/)
  .messages({'string.pattern.base':'Use 4–15 characters, starting with a letter.'});

// Only the owner can provision or disable a linked login. The password is held
// in admins alone. The member identifier cannot match a phone or reset request.
module.exports = function viewers(router, owner) {
  router.post('/viewers', owner, wrap(async (req,res) => {
    const data = validate(Joi.object({
      name:Joi.string().trim().max(50).required(),
      login:viewerId.required(),
      password:password.required()
    }), req.body);
    const hash = await bcrypt.hash(data.password,12);
    try {
      await transaction(async db => {
        const [[viewer]] = await db.query('SELECT id FROM admin_roles WHERE name=?',[role]);
        if (!viewer) reject(503,'Viewer role is not installed.');
        const [admin] = await db.query(
          "INSERT INTO admins(name,email,password_hash,role_id,status) VALUES(?,?,?,?,'active')",
          [data.name,data.login,hash,viewer.id]
        );
        const uid = await createMember(db,{login:data.login,hash:'!owner-managed',name:data.name});
        await db.query('INSERT INTO club_viewers(admin_id,user_id) VALUES(?,?)',[admin.insertId,uid]);
        await postToLedger(db,{
          userId:uid,bucket:'bonus',direction:'credit',type:'bonus',amount:10000,
          idempotencyKey:'viewer:initial:'+uid,note:'Viewer demo coins · no cash value',adminId:req.admin.id
        });
        await db.query("INSERT INTO audit_logs(actor_type,actor_id,action,entity_type,entity_id) VALUES('admin',?,'viewer.create','admin',?)",
          [req.admin.id,admin.insertId]);
      });
    } catch (err) {
      if (err.code==='ER_DUP_ENTRY') reject(409,'This ID is in use. Choose another ID.');
      throw err;
    }
    res.status(201).json({login:data.login,demoCoins:10000});
  }));

  // Retain the linked member and ledger. A tombstone prevents reactivation.
  router.delete('/viewers/:id',owner,wrap(async(req,res)=>{
    const id=validate(Joi.number().integer().positive(),req.params.id);
    await transaction(async db=>{
      const [[row]]=await db.query(`SELECT v.user_id FROM club_viewers v JOIN admins a ON a.id=v.admin_id
        JOIN admin_roles r ON r.id=a.role_id LEFT JOIN admin_profiles p ON p.admin_id=a.id
        WHERE a.id=? AND r.name=? AND p.deleted_at IS NULL FOR UPDATE`,[id,role]);
      if(!row)reject(404,'Viewer not found.');
      await db.query("UPDATE admins SET status='disabled',session_version=session_version+1 WHERE id=?",[id]);
      await db.query("INSERT INTO admin_profiles(admin_id,deleted_at) VALUES(?,UTC_TIMESTAMP()) ON DUPLICATE KEY UPDATE deleted_at=UTC_TIMESTAMP()",[id]);
      await db.query('DELETE FROM admin_sessions WHERE admin_id=?',[id]);
      await db.query("UPDATE users SET status='closed',block_reason='Viewer access deleted' WHERE id=?",[row.user_id]);
      await db.query('UPDATE user_sessions SET revoked_at=NOW() WHERE user_id=? AND revoked_at IS NULL',[row.user_id]);
      await db.query("INSERT INTO audit_logs(actor_type,actor_id,action,entity_type,entity_id) VALUES('admin',?,'viewer.delete','admin',?)",[req.admin.id,id]);
    });
    res.json({deleted:true});
  }));

  router.patch('/viewers/:id', owner, wrap(async (req,res) => {
    const id = validate(Joi.number().integer().positive(),req.params.id);
    const data = validate(Joi.object({
      name:Joi.string().trim().min(2).max(50),status:Joi.string().valid('active','disabled').required(),password
    }),req.body);
    const hash = data.password ? await bcrypt.hash(data.password,12) : null;
    await transaction(async db => {
      const [[viewer]] = await db.query(
        `SELECT v.user_id FROM club_viewers v JOIN admins a ON a.id=v.admin_id
           JOIN admin_roles r ON r.id=a.role_id LEFT JOIN admin_profiles p ON p.admin_id=a.id WHERE p.deleted_at IS NULL AND a.id=? AND r.name=? FOR UPDATE`,[id,role]);
      if (!viewer) reject(404,'Viewer not found.');
      await db.query('UPDATE admins SET name=COALESCE(?,name),status=?,password_hash=COALESCE(?,password_hash),session_version=session_version+1 WHERE id=?',
        [data.name||null,data.status,hash,id]);
      await db.query('UPDATE user_sessions SET revoked_at=NOW() WHERE user_id=? AND revoked_at IS NULL',[viewer.user_id]);
      await db.query("INSERT INTO audit_logs(actor_type,actor_id,action,entity_type,entity_id,new_value) VALUES('admin',?,'viewer.update','admin',?,?)",
        [req.admin.id,id,JSON.stringify({status:data.status,passwordReset:Boolean(hash)})]);
    });
    res.json({saved:true});
  }));
};
