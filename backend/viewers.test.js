const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
require('dotenv').config({quiet:true});
process.env.JWT_ACCESS_SECRET=crypto.randomUUID();
process.env.JWT_REFRESH_SECRET=crypto.randomUUID();
process.env.REAL_MONEY_ENABLED='false';
process.env.NODE_ENV='test';
const pool=require('./config/db');
const lottery=require('./src/routes/lottery');

// Run only against temporary schema copies on a single connection.
test('Member sign-up, branding and linked viewer',async t=>{
  const db=await pool.getConnection();
  t.after(async()=>{db.destroy();await pool.end();});
  const tables=`admin_sessions admin_profiles admin_test_rounds club_viewers club_invite_codes users wallets wallet_ledger user_sessions login_history
    club_jobs club_media site_settings game_providers manual_payment_settings trc20_receipts manual_payment_requests
    game_categories games game_sessions admin_roles admin_permissions admins bonuses user_bonuses
    notifications announcements banners referrals audit_logs demo_rounds demo_picks withdrawal_requests`.split(/\s+/);
  for(const table of tables) await db.query('CREATE TEMPORARY TABLE check_'+table+' LIKE '+table);
  const query=(sql,args)=>{
    const statement=sql.replace(/\b(FROM|INTO|JOIN|UPDATE)\s+(\w+)/gi,(_,op,name)=>
      op+' '+(tables.includes(name)?'check_':'')+name);
    assert.match(statement.trim(),/^(SELECT\s|INSERT (?:IGNORE )?INTO check_|UPDATE check_|DELETE FROM check_)/i);
    return db.query(statement,args);
  };
  pool.query=query;
  pool.getConnection=async()=>({query,beginTransaction:()=>db.beginTransaction(),commit:()=>db.commit(),rollback:()=>db.rollback(),release(){}});
  const password=crypto.randomUUID();
  await query("INSERT INTO admin_roles(id,name,label) VALUES (1,'super_admin','Owner'),(2,'club_viewer','Read-only viewer')");
  await query("INSERT INTO admin_permissions(role_id,permission) VALUES(1,'*')");
  await query("INSERT INTO admins(name,email,password_hash,role_id) VALUES('Owner','owner@example.invalid',?,1)",[await bcrypt.hash(password,5)]);
  await query("INSERT INTO game_providers(id,code,name,status,mode) VALUES(1,'internal','Club','active','sandbox')");
  await query("INSERT INTO game_categories(id,code,name) VALUES(1,'lottery','Lottery'),(2,'slots','Slots')");
  const games=['wingo','k3','5d','trx','moto'];
  await query("INSERT INTO games(provider_id,category_id,code,title,status) VALUES ?",[[...games.map(g=>[1,1,g,g,'active']),[1,2,'slot','Slots','active']]]);
  const app=express();
  app.use(express.json({limit:'1mb'}));
  app.use('/api/lottery',lottery.player);
  app.use('/api/wallet/withdrawals',require('./src/routes/withdrawals'));
  for(const name of ['games','auth','club','wallet','payments','admin','notifications'])app.use('/api/'+name,require('./src/routes/'+name));
  app.use((err,req,res,next)=>{t.diagnostic(req.path+' '+(err.code||err.name));res.status(500).json({error:'Test server error'});});
  const server=app.listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await new Promise(resolve=>server.once('listening',resolve));
  const base='http://127.0.0.1:'+server.address().port+'/api';
  async function call(path,token,body,status=200,method=body?'POST':'GET'){
    if (path==='/auth/login' || path==='/auth/register') {
      body={...body,puzzle:{id:require('./services/puzzle').issue(path.slice(6),200),x:200}};
    }
    const response=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined});
    assert.equal(response.status,status,method+' '+path+' returned '+response.status);
    return response.json();
  }
  const owner=(await call('/admin/login',null,{email:'owner@example.invalid',password})).token;
  await t.test('Remembered session is HttpOnly and individually revocable',async()=>{
    const result=await fetch(base+'/admin/login',{method:'POST',headers:{'Content-Type':'application/json','X-Admin-Panel':'1'},
      body:JSON.stringify({email:'Owner',password,remember:true})});
    assert.equal(result.status,200);
    const cookie=result.headers.get('set-cookie');
    assert.ok(cookie.includes('HttpOnly')&&cookie.includes('SameSite=Strict'));
    assert.equal((await result.json()).token,undefined);
    const check=()=>fetch(base+'/admin/me',{headers:{Cookie:cookie.split(';')[0],'X-Admin-Panel':'1'}});
    assert.equal((await check()).status,200);
    const {sessions}=await call('/admin/profile',owner);
    assert.equal(sessions.length,2);
    await call('/admin/profile/sessions/'+sessions.find(s=>!s.current).id,owner,{},200,'DELETE');
    assert.equal((await check()).status,401);
  });
  await t.test('No OTP required, old codes work, all invitations visible without rewards',async()=>{
    const entry=await call('/auth/register',null,{phone:'9000000001',password},201);
    const me=await call('/auth/me',entry.accessToken);
    assert.match(me.referral_code,/^\d{12}$/);
    await query("UPDATE users SET referral_code='LEGACY01' WHERE id=?",[me.id]);
    for(const [i,referral_code] of [me.referral_code,'LEGACY01'].entries()){
      await call('/auth/register',null,{phone:String(9000000002+i),password,referral_code},201);
    }
    await call('/auth/register',null,{phone:'9000000004',password,referral_code:'invalid'},400);
    await query("DELETE FROM referrals WHERE referrer_id=? LIMIT 1",[me.id]);
    const login=await call('/auth/login',null,{phone:'9000000001',password});
    assert.equal((await call('/club/invitations',login.accessToken)).refs.length,2);
    assert.equal((await call('/auth/me',login.accessToken)).referral_code,me.referral_code);
  });
  await t.test('Logo, splash and banner save independently',async()=>{
    const file=await require('sharp')({create:{width:24,height:24,channels:3,background:'#265394'}}).png().toBuffer();
    const {url}=await call('/admin/studio/media',owner,{data:file.toString('base64')},201);
    const save=(key,body)=>call('/admin/studio/pages/'+key,owner,body,200,'PUT');
    await save('site',{title:'Test Club'});
    await save('site',{logo:url});
    await save('splash',{enabled:true,image:url,frequency:'session'});
    await save('bannerArt',{slots:url});
    await save('bannerArt',{lottery:url});
    const site=await call('/games/site');
    assert.deepEqual(site.site,{title:'Test Club',logo:url});
    assert.deepEqual(site.bannerArt,{slots:url,lottery:url});
    assert.equal(site.splash.frequency,'session');
    assert.equal(site.splash.image,url);
  });
  const viewer={name:'Test player',login:'tester01',password};
  const create='/admin/operations/viewers';
  await call(create,owner,viewer,201);
  await call(create,owner,viewer,409);
  const admin=(await call('/admin/login',null,{email:viewer.login,password})).token;
  const login=()=>call('/auth/login',null,{phone:viewer.login,password});
  const {accessToken:member,refreshToken}=await login();
  await t.test('Viewer can inspect modules but cannot change admin state',async()=>{
    assert.equal((await call('/admin/me',admin)).readOnly,true);
    await call('/admin/users',admin);
    assert.equal((await call('/admin/apk',admin)).release,null);
    await call('/admin/apk',admin,{},403,'PUT');
    const address='T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb';
    await call('/admin/trc20',admin,{address},403,'PUT');
    await call('/admin/trc20',owner,{address:'invalid'},400,'PUT');
    await call('/admin/trc20',owner,{address},200,'PUT');
    assert.equal((await call('/admin/trc20',admin)).address,address);
    await call('/payments/trc20',member,null,403);
    await call('/admin/apk',owner,{},415,'PUT');
    await call('/games/android.apk',null,null,404);
    await call('/admin/operations/team',admin);
    await call('/admin/lottery?scope=config',admin);
    await call('/admin/studio/providers',admin);
    await call('/admin/operations/notify',owner,{title:'Sample',body:'Viewer check',public_id:''});
    const sent=await call('/admin/operations/notifications',admin);
    assert.equal(sent.items[0].title,'Sample');
    await call('/admin/payment-settings',admin);
    assert.equal((await call('/admin/content?table=games',admin)).games.length,6);
    await call('/admin/users',member,null,401);
    await call('/wallet/inr',admin,null,401);
    for(const [method,path] of [['POST','operations/viewers'],['PUT','operations/roles'],['PUT','operations/team'],
      ['PUT','studio/pages/site'],['POST','studio/media'],['DELETE','studio/media/123'],['PUT','lottery/wingo'],
      ['PATCH','users/1/status'],['PUT','content/games'],['PATCH','withdrawals/1'],['PATCH','deposits/1'],['PUT','payment-settings']]){
      await call('/admin/'+path,admin,{},403,method);
    }
    await call('/admin/operations/roles',owner,{role:2,grants:['users.manage']},403,'PUT');
    await call('/payments/requests',member,{amount:10},403);
    await call('/wallet/withdrawals',member,{amount:10},403);
    await call('/auth/change-password',member,{},403);
  });
  await t.test('Owner adjusts bonus only and closes member access',async()=>{
    const session=await call('/auth/login',null,{phone:'9000000002',password});
    const user=await call('/auth/me',session.accessToken);
    const path='/admin/operations/members/'+user.id;
    const body={action:'add',amount:35,reason:'Test',key:crypto.randomUUID()};
    await call(path+'/coins',admin,body,403);
    await call(path+'/account',admin,{reason:'Test'},403,'DELETE');
    await call(path+'/coins',owner,body);
    await call(path+'/coins',owner,body);
    const sub={...body,action:'subtract',key:crypto.randomUUID(),amount:12};
    await call(path+'/coins',owner,sub);
    await call(path+'/coins',owner,{...sub,key:crypto.randomUUID(),amount:1000000},409);
    const after=await call('/auth/me',session.accessToken);
    assert.equal(+after.bonus_balance,+user.bonus_balance+23);
    assert.equal(+after.balance,+user.balance);
    await call(path+'/account',owner,{reason:'Test'},200,'DELETE');
    await call('/auth/me',session.accessToken,null,401);
    assert.ok(!(await call('/admin/users',owner)).users.some(r=>r.id===user.id));
  });
  await t.test('Public practice and viewer timers',async()=>{
    for(const game of games){
      const round=await call('/lottery/practice/'+game,null);
      assert.ok(round.practice&&round.enabled);
      assert.equal(round.balance,undefined);
      if(['wingo','5d'].includes(game)){
        const timers=game==='wingo'?[30,60,180,300]:[60,180,300,600];
        assert.deepEqual(round.timers,timers);
        for(const seconds of timers){
          assert.equal((await call('/lottery/practice/'+game+'?seconds='+seconds,null)).seconds,seconds);
          assert.equal((await call('/lottery/'+game+'?seconds='+seconds,member)).seconds,seconds);
        }
      }
    }
    const now=Date.now();
    const clock=t.mock.method(Date,'now',()=>now+61000);
    const round=await call('/lottery/practice/5d',null);
    clock.mock.restore();
    assert.equal(round.history[0].result.length,5);
  });
  await t.test('One 10,000 credit, five playable games and isolated settlement',async()=>{
    const {accessToken:again}=await login();
    const wallet=await call('/wallet/inr',again);
    assert.equal(wallet.currency,'DEMO');
    assert.equal(wallet.withdrawable,false);
    assert.equal(wallet.balance,10000);
    assert.equal((await call('/auth/me',member)).balance,10000);
    const now=Date.now();
    const seconds=60;
    const start=Math.floor(now/600000)*600000;
    const clock=t.mock.method(Date,'now',()=>start+10000);
    for(const game of games){
      const path='/lottery/'+game;
      const round=await call(path+'?seconds='+seconds,member);
      assert.equal(round.enabled,true);
      const group=Object.keys(round.options)[0];
      const body={seconds:round.seconds,closes_at:round.closes_at,choice:group+':'+round.options[group][0],amount:10};
      await call(path,member,body,201);
      await call(path,member,body,409);
    }
    assert.equal((await call('/wallet/inr',member)).balance,9950);
    clock.mock.mockImplementation(()=>start+601000);
    await lottery.settle();
    await lottery.settle();
    clock.mock.restore();
    const [[row]]=await query("SELECT COUNT(*) n FROM demo_picks WHERE correct IS NOT NULL");
    assert.equal(row.n,5);
    const [[ledger]]=await query("SELECT SUM(bucket='main') cash,SUM(type='bonus') bonuses FROM wallet_ledger");
    assert.equal(Number(ledger.cash),0);
    assert.equal(Number(ledger.bonuses),1);
  });
  await t.test('Owner disables access and revokes both sessions',async()=>{
    const {id}=await call('/admin/me',admin);
    await call(create+'/'+id,owner,{status:'disabled'},200,'PATCH');
    await call('/admin/me',admin,null,401);
    await call('/auth/refresh',null,{refreshToken},401);
    await call('/auth/me',member,null,401);
    await call('/auth/login',null,{phone:viewer.login,password},401);
    const changed=crypto.randomUUID();
    await call(create+'/'+id,owner,{status:'active',password:changed},200,'PATCH');
    await call('/auth/login',null,{phone:viewer.login,password},401);
    const renewed=await call('/auth/login',null,{phone:viewer.login,password:changed});
    const again=await call('/admin/login',null,{email:viewer.login,password:changed});
    assert.ok((await call('/admin/me',again.token)).readOnly);
    const [[records]]=await query("SELECT COUNT(*) n FROM wallet_ledger WHERE type='bonus'");
    assert.equal(records.n,1);
    assert.ok((await call('/auth/me',renewed.accessToken)).demo);
    await call('/admin/profile',again.token,{},403,'PUT');
    await call(create+'/1',again.token,{},403,'DELETE');
    await call(create+'/1',owner,{},404,'DELETE');
    await call('/admin/profile/password',again.token,{},403,'PUT');
    const path='/admin/test-rounds?game=';
    for(const [game,result] of Object.entries({wingo:[0],trx:[9],moto:[10,2,1],k3:[3,4,5],'5d':[1,0,1,0,1]})){
      const {closes}=(await call(path+game,owner)).rounds[1];
      await call(path+game,again.token,{closes,result},403,'PUT');
      await call(path+game,owner,{closes,result:[99]},400,'PUT');
      await call(path+game,owner,{closes,result},200,'PUT');
      await call(path+game,owner,{closes,result},200,'PUT');
      await call(path+game,owner,{closes,result:null},200,'PUT');
      await call(path+game,owner,{closes,result},200,'PUT');
    }
    const fake=t.mock.method(Date,'now',()=>future);
    const future=new Date().getTime()+60000;
    await require('./src/routes/testRounds').finish();
    fake.mock.restore();
    const [closed]=await query('SELECT * FROM admin_test_rounds WHERE overridden=1');
    assert.equal(closed.length,5);
    assert.ok(closed.every(r=>!r.preset&&r.result));
    assert.equal(closed.find(r=>r.game==='moto').result,'10,2,1');
    const [[audit]]=await query("SELECT COUNT(*) n FROM audit_logs WHERE action LIKE 'test.result.%'");
    assert.equal(audit.n,20);
    await call(path+'wingo',owner,{closes:0,result:[1]},409,'PUT');
    await call(create+'/'+id,owner,{},200,'DELETE');
    await call('/admin/me',again.token,null,401);
    assert.ok(!(await call('/admin/users',owner)).users.some(row=>row.viewer_id===id));
    await call('/auth/me',renewed.accessToken,null,401);
    await call(create+'/'+id,owner,{status:'active'},404,'PATCH');
    const image=(await require('sharp')({create:{width:32,height:32,channels:3,background:'#2266ff'}}).png().toBuffer()).toString('base64');
    await call('/admin/profile',owner,{image,name:'Updated',email:'owner@example.invalid',mobile:'1234567890'},200,'PUT');
    assert.equal((await call('/admin/profile',owner)).name,'Updated');
    assert.ok((await call('/admin/profile',owner)).photo.startsWith('data:image/webp;base64,'));
    const {recent}=await call('/admin/operations/overview',owner);
    assert.ok(recent.length&&recent.every((row,i)=>!i||row.created_at<=recent[i-1].created_at));
    assert.equal(new Set(recent.map(row=>row.type+row.id)).size,recent.length);
    await call('/admin/profile/password',owner,{current:'invalid',password:changed,confirm:changed},400,'PUT');
    await call('/admin/profile/password',owner,{current:password,password:changed,confirm:changed},200,'PUT');
    await call('/admin/me',owner,null,401);
    assert.ok((await call('/admin/login',null,{email:'owner@example.invalid',password:changed})).token);
  });
  await t.test('Scheduled practice slides from 500 to 501 without a page 51',async()=>{
    const url='/lottery/practice/wingo?seconds=30';
    // Keep fixtures separate from previous simulated viewer rounds.
    const [[{latest}]]=await query("SELECT MAX(closes_at) latest FROM demo_rounds WHERE game='wingo' AND seconds=30");
    const end=Math.max(Number(latest),Math.floor(Date.now()/30000)*30000)+501*30000;
    const samples=Array.from({length:500},(_,i)=>['wingo',30,end-(i+1)*30000,'[3]']);
    const insert=rows=>query('INSERT INTO demo_rounds(game,seconds,closes_at,result) VALUES ?',[rows]);
    await insert(samples);
    const mode=process.env.REAL_MONEY_ENABLED;
    try {
      process.env.REAL_MONEY_ENABLED='true';
      assert.equal((await call(url)).historyTotal,500);
      const last=async()=>call(url+'&page=50');
      assert.equal((await last()).rows.at(-1).closes_at,end-500*30000);
      await insert([['wingo',30,end,'[7]']]);
      const first=await call(url);
      assert.equal(first.historyTotal,500);
      assert.equal(first.history[0].closes_at,end);
      assert.equal((await last()).rows.at(-1).closes_at,end-499*30000);
      await call(url+'&page=51',null,null,400);
      const moto=Array.from({length:101},(_,i)=>['moto',60,end-86400000-i*60000,'[1,4,10]']);
      await insert(moto);
      const race=await call('/lottery/practice/moto?seconds=60');
      assert.equal(race.history.length,100);
      assert.ok(race.history.at(-1).hits.includes('3rd:Big'));
    } finally { process.env.REAL_MONEY_ENABLED=mode; }
  });
});
