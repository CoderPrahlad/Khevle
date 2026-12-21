// Integration test: all queries stay on one connection with session-only temporary tables.
require('dotenv').config({quiet:true});
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const pool = require('./config/db');
const {draw,winners,games} = require('./services/draws');
const {signAccess} = require('./src/utils/jwt');
const {player,admin,settle,schedule} = require('./src/routes/lottery');

test('game rules',()=>{
  assert.ok(winners('wingo',[0]).includes('Color:Violet'));
  assert.ok(winners('trx',[5]).includes('Color:Green'));
  assert.ok(winners('5d',[9,5,4,3,2]).includes('Sum:Big'));
  assert.ok(winners('k3',[3,3,3]).includes('Pattern:Triple'));
  assert.ok(winners('k3',[1,1,4]).includes('Pattern:Pair'));
  assert.ok(winners('moto',[1,6,10]).includes('2nd:Big'));
  for(let i=0;i<100;i++) assert.equal(new Set(draw('moto')).size,3);
});

test('demo API and settlement',async t=>{
  assert.equal(process.env.REAL_MONEY_ENABLED,'false');
  t.after(()=>pool.end());
  const db = await pool.getConnection();
  t.after(()=>db.destroy());
  for (const table of ['game_providers','club_jobs','user_sessions','games','game_categories','demo_rounds','demo_picks','wallets','wallet_ledger','audit_logs','site_settings','admin_permissions']) {
    await db.query('CREATE TEMPORARY TABLE mock_'+table+' LIKE '+table);
  }
  await db.query('CREATE TEMPORARY TABLE mock_users(id INT,status VARCHAR(20),public_id VARCHAR(10),nickname VARCHAR(40))');
  await db.query('CREATE TEMPORARY TABLE mock_admins(id INT,role_id INT)');
  await db.query("INSERT INTO mock_users VALUES (1,'active','TESTUID','Practice')");
  await db.query('INSERT INTO mock_wallets(user_id,balance) VALUES(1,500)');
  await db.query('INSERT INTO mock_admins VALUES(1,1)');
  await db.query("INSERT INTO mock_game_categories(id,code,name) VALUES(1,'lottery','Lottery')");
  for(const code of Object.keys(games)) await db.query("INSERT INTO mock_games(provider_id,category_id,code,title) VALUES(1,1,?,?)",[code,code]);
  await db.query("INSERT INTO mock_user_sessions(user_id,token_hash,expires_at) VALUES(1,'test',DATE_ADD(NOW(),INTERVAL 1 DAY))");
  await db.query("INSERT INTO mock_club_jobs(name,status) VALUES('rounds','waiting')");
  await db.query("INSERT INTO mock_game_providers(id,code,name,status) VALUES(1,'internal','Club','active')");
  const query = (sql,args)=>db.query(sql.replace(/\b(game_providers|club_jobs|user_sessions|games|game_categories|demo_rounds|demo_picks|wallets|wallet_ledger|audit_logs|site_settings|admin_permissions|users|admins)\b/g,"mock_$1"),args);
  pool.query = query;
  pool.getConnection = async()=>({query,beginTransaction:()=>db.beginTransaction(),commit:()=>db.commit(),rollback:()=>db.rollback(),release(){}});
  const app = express();
  app.use(express.json());
  app.use('/player',player);
  app.use('/admin',(req,res,next)=>{req.admin={id:1};next();},admin);
  const server=app.listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await new Promise(resolve=>server.once('listening',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  const token=signAccess({sub:1,sid:1,role:'user'});
  async function call(path,status=200,body) {
    const response=await fetch(base+path,{method:body?(path.startsWith('/admin')?'PUT':'POST'):'GET',
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
    assert.equal(response.status,status,path);
    return response.json();
  }
  assert.equal((await fetch(base+'/player/wingo')).status,401);
  await call('/admin',403);
  await call('/admin/wingo/monitor?seconds=60',403);
  await query("INSERT INTO admin_permissions(role_id,permission) VALUES(1,'games.manage')");
  assert.equal((await call('/admin')).configs.length,5);
  await call('/admin/wingo/monitor?seconds=10',400);
  await call('/admin/wingo/monitor?seconds=60&from=2026-02-30',400);
  const minute=Math.floor(Date.now()/60000)*60000;
  t.mock.method(Date,'now',()=>minute+1000);
  const config={enabled:true,timers:[60],reward:0,message:'Free play'};
  await call('/admin/wingo',400,{...config,reward:10});
  await call('/admin/wingo',200,config);

  await schedule();await schedule();
  const [[current]]=await query("SELECT closes_at FROM demo_rounds WHERE game='wingo' AND seconds=60 AND result IS NULL");
  assert.equal(current.closes_at,minute+60000);
  const [[active]]=await query("SELECT COUNT(*) n FROM demo_rounds WHERE game='wingo' AND result IS NULL");
  assert.equal(active.n,1);
  for(const game of Object.keys(games)){
    const url='/player/'+game+'?seconds=60';
    const {closes_at,seconds,options,coinEntry,balance,message}=await call(url);
    if(game==='wingo')assert.equal(message,'Free play');
    assert.equal(coinEntry,false);assert.equal(balance,null);
    const group=Object.keys(options)[0];
    const pick={closes_at,seconds,choice:group+':'+options[group][0]};
    await call('/player/'+game,410,{...pick,unit:1});
    await call('/player/'+game,400,{...pick,choice:'bad'});
    Date.now.mock.mockImplementation(()=>closes_at-5000);
    await call('/player/'+game,409,pick);
    Date.now.mock.mockImplementation(()=>minute+1000);
    await call('/player/'+game,201,pick);
    await call('/player/'+game,409,pick);
    await call('/player/'+game,201,{...pick,choice:group+':'+options[group][1]});
    const saved=await call(url);
    assert.equal(saved.mine.length,2);
    const monitor=await call('/admin/'+game+'/monitor?seconds=60&q=Practice');
    assert.equal(monitor.participants,1);
    assert.equal(monitor.entries,2);
    assert.equal(monitor.counts[pick.choice],1);
    assert.equal(monitor.rows[0].public_id,'TESTUID');
    assert.equal(monitor.round.closes_at,closes_at);
    assert.equal(monitor.round.result,null);
    assert.ok(saved.mine.every(row=>row.submitted_at.endsWith('Z')));
  }
  Date.now.mock.mockImplementation(()=>minute+61000);
  await Promise.all([settle(),settle()]);
  const [picks]=await query('SELECT p.game,p.choice,p.correct,r.result FROM demo_picks p JOIN demo_rounds r USING(game,seconds,closes_at)');
  assert.equal(picks.length,10);
  for(const p of picks)assert.equal(Boolean(p.correct),winners(p.game,JSON.parse(p.result)).includes(p.choice));
  await schedule();
  const past=await call('/admin/wingo/monitor?seconds=60&round='+(minute+60000)+'&q=NoSuchMember');
  assert.equal(past.entries,2);
  assert.equal(past.matches,0);
  assert.ok(past.round.result);
  const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(minute+60000);
  const filtered=await call('/admin/wingo/monitor?seconds=60&from='+day+'&to='+day);
  assert.equal(filtered.history[0].closes_at,minute+60000);
  const next=await call('/player/wingo?seconds=60');
  assert.equal(next.closes_at,minute+120000);
  assert.equal(next.practicePoints,Number(next.mine.filter(p=>p.correct).length));
  await call('/admin/wingo',200,{...config,enabled:false});
  await call('/player/wingo',409,{seconds:60,closes_at:next.closes_at,choice:'Number:2'});
  await call('/admin/wingo',200,config);
  const samples=Array.from({length:502},(_,i)=>['wingo',60,minute-i*60000,'[3]']);
  await query('INSERT INTO demo_rounds(game,seconds,closes_at,result) VALUES ?',[samples]);
  Date.now.mock.mockImplementation(()=>minute+150000);
  await settle();
  const last=await call('/player/wingo/history?seconds=60&page=50');
  const monitor=await call('/admin/wingo/monitor?seconds=60&historyPage=50');
  assert.equal(monitor.history.length,10);
  assert.equal(monitor.historyTotal,500);
  assert.equal(last.total,500);assert.equal(last.rows.length,10);
  await call('/player/wingo/history?seconds=60&page=51',400);
  const [[ledger]]=await query('SELECT COUNT(*) n FROM wallet_ledger');
  assert.equal(ledger.n,0);
  const [[wallet]]=await query('SELECT balance FROM wallets WHERE user_id=1');
  assert.equal(wallet.balance,500);
});
