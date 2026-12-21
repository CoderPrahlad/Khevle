// Additive and repeatable. Existing roles and grants are preserved.
require('dotenv').config({quiet:true});
const pool=require('../config/db');
async function upgrade(){
  if(process.env.REAL_MONEY_ENABLED!=='false')throw new Error('Demo environment required');
  const [columns]=await pool.query('SELECT TABLE_NAME t,COLUMN_NAME c FROM information_schema.columns WHERE table_schema=DATABASE()');
  const fields=[
    ['game_categories','image_url','VARCHAR(255) NULL'],['games','is_new','TINYINT DEFAULT 0'],
    ['games','featured','TINYINT DEFAULT 0'],['banners','starts_at','DATETIME NULL'],['banners','ends_at','DATETIME NULL'],
    ['demo_picks','correct','TINYINT NULL'],['admins','session_version','INT UNSIGNED NOT NULL DEFAULT 0']
  ];
  for(const [table,field,type] of fields)if(!columns.some(c=>c.t===table&&c.c===field)){
    await pool.query('ALTER TABLE ?? ADD COLUMN ?? '+type,[table,field]);
  }
  await pool.query(`CREATE TABLE IF NOT EXISTS club_media (
    hash CHAR(64) PRIMARY KEY, image MEDIUMBLOB NOT NULL, uploaded_by INT UNSIGNED NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`);
  await pool.query(`CREATE TABLE IF NOT EXISTS club_jobs (
    name VARCHAR(64) PRIMARY KEY, status VARCHAR(16), last_run DATETIME, last_success DATETIME,
    error_code VARCHAR(64), failures INT DEFAULT 0, lease_until DATETIME) ENGINE=InnoDB`);
  await pool.query("INSERT IGNORE INTO club_jobs(name,status) VALUES('rounds','waiting')");
  const roles={
    sub_admin:['users.view','users.manage','games.manage','announcements.manage','reports.view','audit.view'],
    user_manager:['users.view','users.manage'],
    content_manager:['announcements.manage','bonuses.manage'],
    payment_reviewer:['records.view','records.review'],
    analyst:['reports.view'],
  };
  const db=await pool.getConnection();
  try{
    await db.beginTransaction();
    for(const [name,grants] of Object.entries(roles)){
      const [result]=await db.query('INSERT IGNORE INTO admin_roles(name,label) VALUES(?,?)',[name,name.replaceAll('_',' ')]);
      if(result.affectedRows)await db.query('INSERT INTO admin_permissions(role_id,permission) VALUES ?',[grants.map(g=>[result.insertId,g])]);
    }
    await db.commit();
  }catch(e){await db.rollback();throw e;}finally{db.release();}
  console.log('Club upgrade ready. No existing rows replaced.');
}
upgrade().catch(e=>{console.error(e.code||e.name);process.exitCode=1;}).finally(()=>pool.end());
