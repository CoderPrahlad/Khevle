const pool = require('../config/db');
const reject = (status,message)=>{throw Object.assign(new Error(message),{clubStatus:status});};
const wrap = fn => (req,res,next)=>Promise.resolve(fn(req,res,next)).catch(err=>{
  if (err.clubStatus) return res.status(err.clubStatus).json({error:err.message});
  if (err.code==='ER_DUP_ENTRY') return res.status(409).json({error:'Already claimed or code already in use.'});
  next(err);
});
async function transaction(fn) {
  const db=await pool.getConnection();
  try {
    await db.beginTransaction();
    const result=await fn(db);
    await db.commit();
    return result;
  } catch(err) { await db.rollback(); throw err; }
  finally {db.release();}
}
function validate(schema,input) {
  const {error,value}=schema.required().validate(input);
  if(error) reject(400,error.details[0].message);
  return value;
}
const eventFields=`id,name,type,amount,valid_from,valid_to,
  JSON_UNQUOTE(JSON_EXTRACT(eligibility,'$.description')) AS description,
  CASE WHEN valid_from>UTC_TIMESTAMP() THEN 'upcoming' WHEN valid_to<=UTC_TIMESTAMP() THEN 'expired' ELSE 'active' END AS phase`;
function calendar() {
  const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(Date.now());
  const d=new Date(day+'T00:00:00Z');
  d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);
  return {day,week:d.toISOString().slice(0,10)};
}
function claimKey(event,{day,week}) {
  return 'club:'+event.id+':'+(event.type==='daily'?day:event.type==='weekly'?week:'once');
}
module.exports={reject,wrap,transaction,validate,eventFields,calendar,claimKey};
