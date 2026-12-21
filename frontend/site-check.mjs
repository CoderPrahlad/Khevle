import {preview} from 'vite';
import {spawn} from 'node:child_process';
import {mkdtempSync,writeFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import draws from '../backend/services/draws.js';
const previewDirectory='../documentation/preview';
mkdirSync(previewDirectory,{recursive:true});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const games=await (await fetch('http://localhost:5000/api/games')).json();
const events=['daily','welcome','weekly','referral'].map((type,i)=>({id:i+1,type,phase:'active',amount:10,name:['Attendance bonus','First gift','Weekly reward','Invitation bonus'][i],description:'Check in for 10 demo coins.'}));
const wallet={balance:1036,bonus_balance:0};
const user={...wallet,nickname:'Demo Player',public_id:'DEMO123456',referral_code:'INVITE99',last_login_at:'2026-12-16T18:30:00Z'};
const club={events,refs:[],claims:[],games:[],activity:[],practice:[],team:0,notifications:[],day:'2026-12-16',week:'2026-12-14'};
let paid=false,unavailable=false,advance=0,failPost=false;
const submissions=[];
const end=Date.now()+20000;
function get(path){
  if(path.startsWith('/lottery/')){
    const game=path.split('/')[2],result=({wingo:[5],k3:[1,2,3],trx:[9],'5d':[1,2,3,4,5],moto:[1,2,3]})[game];
    const closing=advance===1;
    if(closing)advance++;
    const next=advance&&!closing?end+30000:end;
    const entry={closes_at:end,seconds:30,choice:'Number:5',earned:paid?0:null,correct:paid?1:null,archived:0,result:paid?result:null};
    return {enabled:true,coinEntry:false,balance:null,name:draws.games[game],options:draws.options(game),mine:game==='wingo'?[entry]:submissions.filter(s=>s.game===game),practicePoints:paid?1:0,history:[{closes_at:next-30000,result}],historyTotal:1,now:next-(closing?1600:20000),closes_at:next,timers:draws.durations,seconds:30,reward:0,message:'Save each choice once per round.'};
  }
  return {'/payments/summary':{verified_total:200,pending_total:300,currency:'INR'},'/payments/settings':{enabled:true,upi_url:'upi://pay?cu=INR'},'/payments/requests':{requests:[]},'/games':games,'/games/banners':{banners:[]},'/games/announcements':{announcements:[{id:1,title:'Welcome to KHELV CLUB',content:'Demo coins only'}]},'/auth/me':user,'/club':club,'/wallet':wallet,'/wallet/transactions':{transactions:[],total:0},'/wallet/requests':{requests:[]},'/club/claim':{amount:10}}[path]||{};
}
const server=await preview({configFile:false,preview:{host:'127.0.0.1'},plugins:[{name:'fixture',configurePreviewServer(s){s.middlewares.use('/api',(req,res)=>{res.setHeader('Content-Type','application/json');if(req.url.startsWith('/lottery/')&&unavailable){res.statusCode=503;return res.end('{}');}
if(req.method==='POST'&&req.url.startsWith('/lottery/')){
  if(failPost){res.statusCode=409;return res.end(JSON.stringify({error:'Round closed'}));}
  let body='';req.on('data',chunk=>body+=chunk);req.on('end',()=>{
    const entry={...JSON.parse(body),game:req.url.split('/')[2],id:submissions.length+1,correct:null};
    submissions.unshift(entry);res.end(JSON.stringify(entry));
  });return;
}
res.end(JSON.stringify(get(req.url.split('?')[0])));});}}]});
const url=server.resolvedUrls.local[0];
const configs=Object.entries(draws.games).map(([id,name])=>({id,name,timers:draws.durations,enabled:true,message:'Free practice'}));
const adminData={
  '/me':{role:'super_admin',permissions:['*'],name:'Test owner'},'/operations/overview':{metrics:{users:14,active:13,blocked:1,joined:4,games:26,enabled:25,disabled:1,connected:1,pending:3,approved:8,rejected:1,tickets:1},api:'Online',database:'Online',series:Array.from({length:7},(_,i)=>({day:'2026-12-1'+i,registrations:[0,2,0,1,0,0,1][i],records:[2,1,0,2,3,1,3][i]})),recent:[],jobs:[],uptime:400},
  '/users':{users:[],total:0},'/content':{games:[],game_categories:[],logs:[],sessions:[],plays:[],announcements:[],banners:[],support:[]},'/deposits':{deposits:[],total:0},'/operations/team':{roles:[],admins:[],grants:[],permissions:[]},'/lottery':{configs,durations:draws.durations},'/studio/providers':{providers:[],logs:[]},'/studio/media':{items:[]}
};
function adminSample(url){
  const {pathname,searchParams}=new URL(url,'http://127.0.0.1');
  if(!pathname.endsWith('/monitor'))return adminData[pathname.replace('/admin','')]||{};
  const game=pathname.split('/')[3],config=configs.find(c=>c.id===game),now=Date.now(),seconds=30;
  const current=Math.ceil(now/30000)*30000,closes_at=Number(searchParams.get('round'))||current;
  return {config,current,seconds,now,receivedAt:now,job:{status:'ok',last_success:now-3000},enabled:true,catalogueActive:true,
    options:draws.options(game),round:{closes_at,starts_at:closes_at-30000,result:closes_at<current?[4]:null},
    counts:{'Number:4':1},participants:1,entries:1,matches:1,
    rows:[{id:1,public_id:'TESTUID',nickname:'Sample player',submitted_at:closes_at-28000,choice:'Number:4'}],
    history:[{closes_at:current-30000,result:[4]}],historyTotal:1,limit:10};
}
const admin=await preview({root:'../admin',configFile:false,preview:{host:'127.0.0.1',port:4255},plugins:[{name:'admin-fixture',configurePreviewServer(s){s.middlewares.use('/api',(req,res)=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(adminSample(req.url)));});}}]});
const chrome=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless','--disable-gpu','--no-first-run','--remote-debugging-port=9728','--user-data-dir='+mkdtempSync(join(tmpdir(),'club-site-')),url],{windowsHide:true,stdio:'ignore'});
let ws;
try{
  await wait(2200);
  const pages=await (await fetch('http://127.0.0.1:9728/json')).json();
  ws=new WebSocket(pages.find(p=>p.url.startsWith(url)).webSocketDebuggerUrl);
  await new Promise(r=>ws.onopen=r);
  let id=0,errors=0;
  const call=(method,params={})=>new Promise((resolve,reject)=>{
    ws.onmessage=e=>{const msg=JSON.parse(e.data);
      if(msg.method==='Runtime.exceptionThrown'){errors++;console.log(msg.params.exceptionDetails.exception?.description?.slice(0,250));}
      if(msg.id===id)msg.error?reject(msg.error):resolve(msg.result)};
    ws.send(JSON.stringify({id:++id,method,params}));
  });
  const run=async expression=>(await call('Runtime.evaluate',{expression,returnByValue:true})).result.value;
  const go=async path=>{await call('Page.navigate',{url:url+path});await wait(660);};
  const capture=async name=>writeFileSync(previewDirectory+'/'+name+'.png',Buffer.from((await call('Page.captureScreenshot')).data,'base64'));
  const click=async selector=>{assert.ok(await run('!!document.querySelector('+JSON.stringify(selector)+')'),selector);await run('document.querySelector('+JSON.stringify(selector)+').click()');await wait(350);};
  const size=width=>call('Emulation.setDeviceMetricsOverride',{width,height:845,mobile:true,deviceScaleFactor:1});
  await call('Page.enable');await call('Runtime.enable');
  await call('Emulation.setTimezoneOverride',{timezoneId:'America/Los_Angeles'});
  await size(390);
  await go('');
  assert.ok(await run('document.querySelectorAll(".club-card").length')>0);
  await capture('home');
  await click('.club-nav a[href="/wallet"]');
  assert.equal(await run('location.pathname'),'/login');
  await go('register?ref=INVITE99');
  assert.equal(await run('document.querySelector("#reg-referral")?.value'),'INVITE99');

  await run("localStorage.setItem('khelv-auth',JSON.stringify({state:{accessToken:'fixture'},version:0}))");
  await go('');
  await capture('signed');
  assert.equal(await run('document.querySelector(".kh-amount").innerText'),'200.00');
  await click('.kh-plus');await wait(300);
  assert.equal(await run('location.pathname'),'/wallet');
  assert.ok(await run('document.body.innerText.includes("₹200.00")'));
  await capture('wallet');
  assert.ok(await run('Math.abs(document.querySelector(".wallet-deposit footer").getBoundingClientRect().bottom-document.querySelector(".club-nav").getBoundingClientRect().top)<2'));
  await click('.wallet-presets button:nth-child(2)');
  assert.equal(await run('document.querySelector(".wallet-amount input").value'),'200');
  await click('.wallet-amount button');assert.ok(await run('document.querySelector(".wallet-deposit footer button").disabled'));
  await click('.wallet-deposit header button:last-child');
  assert.ok(await run('document.body.innerText.includes("Deposit History")'));
  await go('');await click('.kh-action[aria-label="Account"]');await wait(380);
  assert.ok(await run('document.body.innerText.includes("₹200.00")'));
  assert.ok(await run('document.body.innerText.includes("17/12/2026 12:00:00 AM")&&!document.body.innerText.includes("Loading")'));
  await go('');await click('.kh-action[aria-label="Customer support"]');await wait(340);
  assert.ok(await run('!!document.querySelector("textarea")'));
  unavailable=true;await go('game/wingo');unavailable=false;
  await click('.draw-retry button');await wait(150);
  await capture('practice');
  unavailable=true;await click('.wg-wallet strong button');
  assert.ok(await run('!!document.querySelector(".wg-board")&&!!document.querySelector(".draw-retry")'));
  unavailable=false;paid=true;
  await click('.wg-wallet strong button');await wait(300);await capture('win');
  assert.ok(await run('!!document.querySelector(".round-win[open]")'));
  await wait(2700);assert.ok(await run('!document.querySelector(".round-win[open]")'));
  advance=1;
  await go('game/trx');
  assert.ok(await run('document.querySelector(".wg-numbers button").matches(":disabled")'));
  const lastRound=await run('document.querySelector(".wg-ticket time").innerText');
  await wait(1780);
  assert.notEqual(await run('document.querySelector(".wg-ticket time").innerText'),lastRound);
  assert.ok(await run('!document.querySelector(".wg-numbers button").matches(":disabled")'));
  advance=0;
  await go('game/k3');await click('.k3-totals button');
  assert.ok(await run('document.querySelector(".demo-sheet")?.innerText.includes("Confirm free pick")'));
  await click('.demo-footer button:last-child');
  await click('.k3-totals button:nth-child(2)');await click('.demo-footer button:last-child');
  assert.deepEqual(submissions.map(p=>p.choice),['Total:4','Total:3']);
  await click('.k3-totals button:first-child');
  assert.ok(await run('document.body.innerText.includes("already saved")'));
  await click('.history-tabs button:last-child');
  assert.equal(await run('document.querySelectorAll(".round-history tbody tr").length'),2);
  await go('game/5d');failPost=true;
  await click('button[aria-label="A 1"]');await click('.demo-footer button:last-child');
  assert.ok(await run('document.body.innerText.includes("Round closed")'));
  failPost=false;
  await click('button[aria-label="A 2"]');await click('.demo-footer button:last-child');
  assert.equal(submissions[0].choice,'A:2');
  await size(320);
  for(const p of ['','activity','promotion','wallet','account','game/rocket','game/fortune','game/mines','game/wingo','game/k3','game/trx','game/5d','game/moto']){
    await go(p);
    const metrics=await run('[document.documentElement.scrollWidth,innerWidth,document.body.innerText.length]');
    console.log('320px',p||'home',metrics);
    assert.ok(metrics[2]>30);assert.equal(metrics[0],metrics[1]);if(!p)await capture('small');
  }
  await size(1200);await go('account');
  assert.equal(await run('document.querySelector(".member").clientWidth'),480);
  await go('');const center=await run('document.querySelector(".kh-amount-box").getBoundingClientRect().x+document.querySelector(".kh-amount-box").clientWidth/2');
  assert.ok(Math.abs(center-600)<3);
  await size(1380);
  await call('Page.navigate',{url:admin.resolvedUrls.local[0]});await wait(650);
  await capture('admin-login');
  assert.equal(await run('document.querySelector("form").checkValidity()'),false);
  await size(320);await wait(200);assert.equal(await run('document.documentElement.scrollWidth'),320);
  await size(1380);
  await click('.staff-field button');assert.equal(await run('document.querySelector("#staff-pass").type'),'text');
  await run("sessionStorage.setItem('khelv-admin','fixture');location.reload()");await wait(1200);
  await capture('dashboard');
  for(let i=0;i<2;i++){
    await click('[aria-label="Toggle sidebar"]');
    assert.equal(await run('document.querySelector(".dash-main").clientWidth'),1380);
    if(!i)await capture('collapsed');
    await click('[aria-label="Toggle sidebar"]');
    assert.equal(await run('document.querySelector(".dash-main").clientWidth'),1380-232);
  }
  await click('.stat-grid article:nth-child(2) button');
  assert.equal(await run('document.querySelector("h1").innerText'),'Users');
  assert.equal(await run('document.querySelector(".dash-tools select").value'),'active');
  await click('aside button');
  const count=await run('document.querySelectorAll("aside button").length');console.log(count,'modules');assert.ok(count>=22);
  await run('[...document.querySelectorAll("aside button")].find(el=>el.innerText.includes("Lottery demos")).click()');await wait(650);
  assert.equal(await run('document.querySelectorAll(".round-games button").length'),5);
  await click('[aria-label="Toggle sidebar"]');
  assert.equal(await run('document.querySelector(".dash-main").clientWidth'),1380);
  await capture('lottery-admin');
  await size(1920);await wait(200);
  assert.equal(await run('document.querySelector(".dash-main").clientWidth'),1920);
  assert.ok(await run('document.querySelector(".round-summary").clientWidth>1400'));
  await size(1380);
  await click('.round-person summary');assert.ok(await run('document.body.innerText.includes("Submitted")'));
  await click('.lottery-monitor td button');assert.ok(await run('document.body.innerText.includes("System result")'));
  await click('.round-tools button');
  for(let i=1;i<=5;i++){
    await click('.round-games button:nth-child('+i+')');
    assert.ok(await run('document.querySelector(".round-summary small")?.innerText.includes(document.querySelector(".round-games button[aria-pressed=true]").innerText)'));
  }
  await click('[aria-label="Toggle sidebar"]');
  await click('aside button');
  await size(375);await capture('dashboard-mobile');
  await click('[aria-label="Toggle sidebar"]');assert.equal(await run('document.querySelector("aside").clientWidth'),243);
  await click('.nav-shade');assert.equal(await run('document.querySelector("aside").clientWidth'),0);
  for(let i=0;i<count;i++){
    await run('document.querySelectorAll("aside button")['+i+'].click()');await wait(150);
    const r=await run('[document.querySelector("h1")?.innerText,document.documentElement.scrollWidth]');
    assert.ok(r?.[0]&&r[1]<=375,JSON.stringify([i,r]));
    if(r[0]==='Lottery demos'){await wait(300);await capture('lottery-mobile');assert.equal(await run('document.documentElement.scrollWidth'),375);}
    if(r[0]==='Game management'){await click('.dash-tools button');assert.ok(await run('!!document.querySelector(".content-fields")'));}
    if(r[0]==='Website settings')assert.ok(await run('!!document.querySelector("input[type=file]")'));
  }
  assert.equal(errors,0);
  console.log('Browser checks passed');
}finally{ws?.close();chrome.kill();server.httpServer.close();admin.httpServer.close();}
