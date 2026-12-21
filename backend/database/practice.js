// Preserve historical rows. Legacy submissions have no recorded submission time.
require('dotenv').config({quiet:true});
const db=require('../config/db');

async function migrate(){
  if(process.env.REAL_MONEY_ENABLED!=='false') throw Error('Practice mode required');
  const [keys]=await db.query('SHOW INDEX FROM demo_picks');
  const has=name=>keys.some(row=>row.Key_name===name);
  const [columns]=await db.query("SHOW COLUMNS FROM demo_picks LIKE 'submitted_at'");
  const changes=[];
  if(process.argv.includes('--rollback')){
    // Never destroy entries or timestamps to restore the old restriction.
    const [multiple]=await db.query('SELECT 1 FROM demo_picks GROUP BY user_id,game,seconds,closes_at HAVING COUNT(*)>1 LIMIT 1');
    if(multiple.length)throw Error('Multiple picks exist. Refusing lossy rollback.');
    if(!has('one_pick'))changes.push('ADD UNIQUE KEY one_pick(user_id,game,seconds,closes_at)');
    if(has('unique_choice'))changes.push('DROP INDEX unique_choice');
  }else{
    if(!columns.length)changes.push('ADD COLUMN submitted_at DATETIME(3) NULL');
    if(!has('unique_choice'))changes.push('ADD UNIQUE KEY unique_choice(user_id,game,seconds,closes_at,choice)');
    if(!has('round_entries'))changes.push('ADD INDEX round_entries(game,seconds,closes_at,id)');
    if(has('one_pick'))changes.push('DROP INDEX one_pick');
  }
  if(changes.length)await db.query('ALTER TABLE demo_picks '+changes.join(', '));
  console.log(changes.length?'Practice schema updated':'Practice schema current');
}
migrate().catch(err=>{console.error(err.code||err.message);process.exitCode=1;}).finally(()=>db.end());
