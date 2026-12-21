const fs = require('node:fs');
const path = require('node:path');
const { inviteCode } = require('../services/members');

async function upgrade(db) {
  const sql = fs.readFileSync(path.join(__dirname, '../../database/viewers.sql'), 'utf8');
  for (const statement of sql.split(';').filter(s => s.trim())) await db.query(statement);
  await db.beginTransaction();
  try {
    const [members] = await db.query(
      `SELECT u.id,u.referral_code FROM users u LEFT JOIN club_invite_codes c ON u.id=c.user_id
       WHERE c.user_id IS NULL ORDER BY u.id FOR UPDATE`
    );
    for (const user of members) {
      const code = /^\d{10,12}$/.test(user.referral_code) ? user.referral_code : await inviteCode(db);
      await db.query('INSERT INTO club_invite_codes(user_id,code) VALUES(?,?)',[user.id,code]);
    }
    await db.commit();
    return members.length;
  } catch (error) {
    await db.rollback();
    throw error;
  }
}

if (require.main === module) {
  require('dotenv').config({path:path.join(__dirname,'../.env'),quiet:true});
  const pool = require('../config/db');
  pool.getConnection().then(async db => {
    try { console.log('Invitation codes added', await upgrade(db)); }
    finally { db.release(); }
  }).catch(err => {
    console.error('Member upgrade failed',err.code || err.name);
    process.exitCode = 1;
  }).finally(() => pool.end());
}
module.exports = upgrade;
