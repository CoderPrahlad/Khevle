const test=require('node:test');
const assert=require('node:assert/strict');
const express=require('express');
const {once}=require('node:events');
const sandbox=require('./providers/hzuraSandbox');

test('sandbox only launches listed demos for the same authorized admin',async t=>{
  const calls=[];
  const env={RENDER_EXTERNAL_URL:'https://club.example',HZURA_SANDBOX_API_KEY:'hz_int_'+require('node:crypto').randomUUID()};
  const game={provider_id:'JILI',name:'Test',id:'slot-1',demo_support:true};
  let admin={id:7};
  const app=express();
  app.use(express.json());
  app.use(sandbox(permission=>{
    assert.equal(permission,'providers.manage');
    return (req,res,next)=>{req.admin=admin;req.sid='test-session';next();};
  },env,async(url,options)=>{
    calls.push({url,options});
    if(calls.length===6)return Response.json({error:'ip_not_allowed'},{status:403});
    if(url.endsWith('/providers'))return Response.json({data:[{id:'JILI',name:'JILI'},{id:'other',name:'Other'}]});
    if(url.includes('provider=other'))return Response.json({data:[{...game,provider_id:'other'},game],pagination:{total:31}});
    if(url.endsWith('/launch'))return Response.json({url:'https://games.example/demo'});
    return Response.json({data:[game,{...game,id:'live',demo_support:false}],total:2});
  }));
  const server=app.listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await once(server,'listening');
  const get=(path,body)=>fetch('http://127.0.0.1:'+server.address().port+path,body?{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  }:{});
  assert.equal((await get('/games?provider=JILI')).status,409);
  assert.equal((await get('/launch',{})).status,409);
  assert.deepEqual(await (await get('/start',{})).json(),{active:true,providers:[{id:'JILI',name:'JILI'},{id:'other',name:'Other'}]});
  const {games}=await (await get('/games?provider=JILI')).json();
  assert.equal(games.length,2);
  assert.equal(games[1].ticket,null);
  assert.equal((await get('/launch',{ticket:games[1].ticket})).status,400);
  const body={ticket:games[0].ticket,mode:'real',currency:'USD'};
  admin={id:8};
  assert.equal((await get('/launch',body)).status,400);
  admin={id:7,readOnly:true};
  assert.equal((await get('/launch',body)).status,403);
  admin={id:7};
  assert.deepEqual(await (await get('/launch',body)).json(),{url:'https://games.example/demo'});
  assert.equal(calls.length,3);
  assert.equal(calls[2].url,'https://api-int.hzura.com/api/v1/casino/games/slot-1/launch');
  assert.equal(calls[2].options.headers.Authorization,'Bearer '+env.HZURA_SANDBOX_API_KEY);
  assert.deepEqual(JSON.parse(calls[2].options.body),{player_id:'sandbox-7',currency:'INR',device:'desktop',mode:'demo',return_url:'https://club.example/?hzura=demo'});
  assert.equal((await get('/stop',{})).status,200);
  assert.equal((await get('/launch',body)).status,409);
  assert.equal(calls.length,3);
  assert.equal((await get('/start',{sandboxKey:'invalid'})).status,400);
  const sandboxKey='hz_int_'+require('node:crypto').randomUUID();
  assert.equal((await (await get('/start',{sandboxKey})).text()).includes(sandboxKey),false);
  const other=await (await get('/games?provider=other')).json();
  assert.equal(other.games.length,1);
  assert.ok(other.games[0].ticket);
  assert.equal(other.more,true);
  assert.equal(calls[4].options.headers.Authorization,'Bearer '+sandboxKey);
  await get('/stop',{});
  assert.match((await (await get('/start',{})).json()).error,/403.*allowlist/);
  assert.equal(calls[5].options.headers.Authorization,'Bearer '+env.HZURA_SANDBOX_API_KEY);
});
