// Private 30-second sandbox. No player rounds, picks, balances or settlements.
const router=require('express').Router();
const pool=require('../../config/db');
const {draw,games}=require('../../services/draws');
const {transaction,reject,wrap}=require('../../services/club');
const interval=30000;
const nextClose=()=>Math.floor(Date.now()/interval)*interval+interval;
const enabled=()=>process.env.REAL_MONEY_ENABLED==='false';
router.use((req,res,next)=>{
  if(!enabled() || !(req.admin.role==='super_admin'||req.admin.readOnly))return res.sendStatus(403);
  if(typeof req.query.game!=='string'||!Object.hasOwn(games,req.query.game))return res.sendStatus(400);
  next();
});
router.get('/',wrap(async(req,res)=>{
  const game=req.query.game,close=nextClose();
  const [rows]=await pool.query('SELECT * FROM admin_test_rounds WHERE game=? AND closes BETWEEN ? AND ?',[game,close-interval,close+interval]);
  const rounds=[close,close+interval].map(closes=>({closes,preset:rows.find(r=>r.closes===closes)?.preset}));
  res.json({game,name:games[game],now:Date.now(),rounds,previous:rows.find(r=>r.closes===close-interval)});
}));
router.put('/',wrap(async(req,res)=>{
  if(req.admin.role!=='super_admin')return res.sendStatus(403);
  const game=req.query.game,{closes,result}=req.body||{};
  const count=game==='5d'?5:['k3','moto'].includes(game)?3:1;
  const valid=n=>Number.isInteger(n)&&(game==='k3'?n>=1&&n<=6:game==='moto'?n>=1&&n<=10:n>=0&&n<=9);
  if(result!==null&&(!Array.isArray(result)||result.length!==count||!result.every(valid)||
      (game==='moto'&&new Set(result).size!==3)))reject(400,'Invalid test result.');
  if(!Number.isSafeInteger(closes)||closes%interval||closes>nextClose()+interval||closes<=Date.now())reject(409,'Select an open test round.');
  await transaction(async db=>{
    await db.query('INSERT IGNORE INTO admin_test_rounds(game,closes) VALUES(?,?)',[game,closes]);
    const [[old]]=await db.query('SELECT preset,result FROM admin_test_rounds WHERE game=? AND closes=? FOR UPDATE',[game,closes]);
    if(old.result||Date.now()>=closes)reject(409,'Round closed.');
    await db.query('UPDATE admin_test_rounds SET preset=? WHERE game=? AND closes=?',[result?.join(',')??null,game,closes]);
    const action=!result?'cancel':old.preset?'update':'save';
    await db.query("INSERT INTO audit_logs(actor_type,actor_id,action,entity_type,entity_id,new_value) VALUES('admin',?,?,'test_round',?,?)",
      [req.admin.id,'test.result.'+action,closes,JSON.stringify({game,result,previous:old.preset})]);
  });
  res.json({ok:true});
}));
async function finish(){
  if(!enabled())return;
  const closes=nextClose()-interval;
  for(const game of Object.keys(games)){
    await pool.query('INSERT IGNORE INTO admin_test_rounds(game,closes) VALUES(?,?)',[game,closes]);
  }
  const [due]=await pool.query('SELECT game,closes FROM admin_test_rounds WHERE closes<=? AND result IS NULL',[closes]);
  for(const r of due){
    await pool.query(`UPDATE admin_test_rounds SET overridden=(preset IS NOT NULL),
      result=COALESCE(preset,?),preset=NULL WHERE game=? AND closes=? AND result IS NULL`,
      [draw(r.game).join(','),r.game,r.closes]);
  }
  await pool.query('DELETE FROM admin_test_rounds WHERE closes<? AND result IS NOT NULL',[closes-86400000]);
}
router.finish=finish;
router.start=()=>{
  async function tick(){
    try{await finish();}catch(err){console.error('Test rounds',err.code||err.name);}
    setTimeout(tick,nextClose()-Date.now()+50).unref();
  }
  tick();
};
module.exports=router;