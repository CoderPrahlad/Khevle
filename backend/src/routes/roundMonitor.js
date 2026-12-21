const Joi=require('joi');
const pool=require('../../config/db');
const {games,durations,options}=require('../../services/draws');

const page=Joi.number().integer().min(1).max(100000).default(1);
const date=Joi.string().pattern(/^\d{4}-\d\d-\d\d$/);
const schema=Joi.object({
  seconds:Joi.number().valid(...durations).required(),
  round:Joi.number().integer().positive(),
  from:date,to:date,q:Joi.string().trim().allow('').max(80).default(''),
  page,historyPage:page
});
const dayStart=day=>Date.parse(day+'T00:00:00+05:30');
const validDay=day=>!day||(Number.isFinite(dayStart(day))&&new Date(day+'T00:00:00Z').toISOString().slice(0,10)===day);
const query=async(sql,args)=>(await pool.query(sql,args))[0];


module.exports=({settings,available,endTime,MAX_PAGES,PAGE_SIZE:limit})=>async function monitor(req,res){
  const {game}=req.params;
  const {value,error}=schema.validate(req.query);
  if(!Object.hasOwn(games,game)||error||value.historyPage>MAX_PAGES||!validDay(value.from)||!validDay(value.to)||value.from>value.to)
    return res.status(400).json({error:'Check the game, duration, date range and page.'});
  const {seconds,round,q,from,to,page,historyPage}=value;
  const receivedAt=Date.now();
  const current=endTime(seconds);
  const target=round||current;
  const args=[game,seconds,target];
  const filters=['game=?','seconds=?','result IS NOT NULL'];
  const dates=[game,seconds];
  if(from){filters.push('closes_at>=?');dates.push(dayStart(from));}
  if(to){filters.push('closes_at<?');dates.push(dayStart(to)+86400000);}
  const [config,active,[job],[record],history]=await Promise.all([
    settings(game),available(game),
    query("SELECT status,last_run,last_success,error_code,failures FROM club_jobs WHERE name='rounds'"),
    query('SELECT closes_at,result,preset_result FROM demo_rounds WHERE game=? AND seconds=? AND closes_at=?',args),
    query(`SELECT closes_at,result,COUNT(*) OVER() AS total FROM demo_rounds
      WHERE ${filters.join(' AND ')} ORDER BY closes_at DESC LIMIT ? OFFSET ?`,
      [...dates,limit,(historyPage-1)*limit])
  ]);
  if(round&&!record)return res.status(404).json({error:'This round is no longer available. Select Live round.'});
  // Counts always describe the whole selected round. Search narrows the entry list only.
  const [rows,entries]=await Promise.all([
    query(`SELECT choice,COUNT(*) AS entries,COUNT(DISTINCT user_id) AS participants
      FROM demo_picks WHERE game=? AND seconds=? AND closes_at=? GROUP BY choice WITH ROLLUP`,args),
    query(`SELECT p.id,u.public_id,u.nickname,p.choice,p.reward,p.submitted_at,p.correct,
      (p.correct IS NULL AND p.earned IS NOT NULL) archived,COUNT(*) OVER() AS total
      FROM demo_picks p JOIN users u ON u.id=p.user_id
      WHERE p.game=? AND p.seconds=? AND p.closes_at=?
      ${q?'AND (LOCATE(?,u.public_id)>0 OR LOCATE(?,u.nickname)>0 OR LOCATE(?,p.choice)>0)':''}
      ORDER BY p.id DESC LIMIT ? OFFSET ?`,[...args,...(q?[q,q,q]:[]),limit,(page-1)*limit])
  ]);
  const totals=rows.find(r=>r.choice===null);
  const counts=Object.fromEntries(rows.filter(r=>r.choice!==null).map(r=>[r.choice,r.entries]));
  const enabled=active&&config.enabled&&config.timers.includes(seconds);
  const now=Date.now();
  res.json({
    game,name:games[game],enabled,catalogueActive:active,config,receivedAt,now,job:job||null,
    current,seconds,round:record?{closes_at:target,starts_at:target-seconds*1000,
      result:record.result?JSON.parse(record.result):null,
      preset_result:record.preset_result?record.preset_result.split(',').map(Number):null}:null,
    participants:totals?.participants??0,entries:totals?.entries??0,counts,options:options(game),
    matches:entries[0]?.total??0,rows:entries,
    history:history.map(r=>({closes_at:r.closes_at,result:JSON.parse(r.result)})),
    historyTotal:Math.min(MAX_PAGES*limit,history[0]?.total??0),limit
  });
};
