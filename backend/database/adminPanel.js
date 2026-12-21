const path=require('node:path');
async function upgrade(db){
  const sql=require('node:fs').readFileSync(path.join(__dirname,'../../database/admin-panel.sql'),'utf8');
  for(const statement of sql.split(';')) if(statement.trim()) await db.query(statement);
}
module.exports=upgrade;
if(require.main===module){
  require('dotenv').config({quiet:true});
  const pool=require('../config/db');
  upgrade(pool).then(()=>console.log('Admin tables ready')).catch(e=>{
    console.error(e.code);process.exitCode=1;
  }).finally(()=>pool.end());
}