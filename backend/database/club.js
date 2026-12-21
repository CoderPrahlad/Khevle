// Additive demo content. Re-running preserves admin edits.
require('dotenv').config({quiet:true});
const pool = require('../config/db');
const catalogue=require('./catalogue.json');
async function seed(){
  if(process.env.REAL_MONEY_ENABLED!=='false') throw Error('Demo mode required');
  const db=await pool.getConnection();
  try {
    await db.beginTransaction();
    for(const [category,code,title,order] of catalogue) {
      await db.query(`INSERT IGNORE INTO games(provider_id,category_id,code,title,sort_order,is_popular)
        SELECT p.id,c.id,?,?,?,? FROM game_providers p CROSS JOIN game_categories c
        WHERE p.code='internal' AND c.code=?`,[code,title,order,category==='popular',category]);
    }
    for(const row of [
      ['club-daily','Attendance bonus','daily',5,'Check in once a day. Resets at midnight in India.'],
      ['club-welcome','First gift','welcome',10,'Collect this one-time club welcome gift.'],
      ['club-invite','Invitation bonus','referral',10,'Earn a bonus for each new member who registers with your code.'],
      ['club-week','Weekly reward','weekly',15,'Collect your weekly bonus. Resets on Monday.']
    ]) await db.query(`INSERT IGNORE INTO bonuses(code,name,type,amount,eligibility)
      VALUES (?,?,?,?,JSON_OBJECT('description',?))`,row);
    await db.query(`INSERT INTO announcements(title,body)
      SELECT 'Welcome to KHELV CLUB','Visit Activity to claim your daily check-in.'
      WHERE NOT EXISTS (SELECT 1 FROM announcements)`);
    await db.commit();
    console.log('Demo content ready');
  } catch(err){await db.rollback();throw err;} finally {db.release();}
}
seed().catch(e=>{console.error(e.code);process.exitCode=1;}).finally(()=>pool.end());
