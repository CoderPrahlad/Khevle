require('dotenv').config({quiet:true});
const pool = require('../config/db');
const sql = require('fs').readFileSync(require('path').join(__dirname,'../../database/lottery.sql'),'utf8');
async function migrate() {
  if (process.env.REAL_MONEY_ENABLED !== 'false') throw Error('Demo mode required');
  for (const statement of sql.split(';')) if (statement.trim()) await pool.query(statement.trim());
  console.log('Demo rounds and picks ready');
}
migrate().catch(e=>{ console.error(e.code==='ER_PARSE_ERROR'?e.sqlMessage:e.code); process.exitCode=1; }).finally(()=>pool.end());

