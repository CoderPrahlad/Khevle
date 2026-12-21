const test=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const pool=require('./config/db');
const gateway=require('./providers/gateway');
const sandbox=require('./providers/sandbox');
test.after(()=>pool.end());

test('deposit prompt defaults off and only writable provider admins can change it',async t=>{
  const express=require('express');
  const app=express();
  app.use(express.json());
  let setting, readOnly=true;
  t.mock.method(pool,'query',async(sql,args)=>{
    if(sql.startsWith('INSERT'))setting=args[0];
    return [[{setting_value:setting}]];
  });
  gateway.admin(app,permission=>(req,res,next)=>{
    assert.equal(permission,'providers.manage');
    req.admin={id:1,readOnly};
    next();
  });
  const server=app.listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await require('node:events').once(server,'listening');
  const url='http://127.0.0.1:'+server.address().port+'/deposit-prompt';
  const get=async()=> (await (await fetch(url)).json()).enabled;
  const put=enabled=>fetch(url,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({enabled})});
  assert.equal(await get(),false);
  assert.equal((await put(true)).status,403);
  readOnly=false;
  assert.equal((await put('false')).status,400);
  for(const value of [true,false]){
    assert.equal((await put(value)).status,200);
    assert.equal(await get(),value);
  }
});

test('Gateway maps catalogue and only launches trusted non-lottery games',async t=>{
  const env={GAME_GATEWAY_URL:'https://api.example.test',GAME_LAUNCH_ORIGINS:'https://play.example.test',
    PROVIDER_KEY_BASE64:crypto.randomBytes(32).toString('base64'),REAL_MONEY_ENABLED:'true'};
  for(const [name,value] of Object.entries(env)){
    const old=process.env[name];
    process.env[name]=value;
    t.after(()=>{if(old===undefined)delete process.env[name];else process.env[name]=old;});
  }
  const row={api_base_url:env.GAME_GATEWAY_URL,status:'active'};
  t.mock.method(pool,'query',async sql=>[[sql.includes('FROM game_providers')?row:{id:1}]]);
  let url='https://play.example.test/game';
  const http=t.mock.method(global,'fetch',async (target,options)=>{
    assert.equal(options.headers.Authorization,'Bearer example-secret');
    assert.equal(options.redirect,'error');
    if(target.endsWith('/games'))return Response.json({games:[{id:22,code:'rocket',title:'Rocket'},{code:'wingo'}]});
    assert.equal(target,env.GAME_GATEWAY_URL+'/launch');
    assert.deepEqual(JSON.parse(options.body),{playerId:'7',gameId:'22',currency:'INR'});
    return Response.json({url});
  });
  const launch=async(code,viewer=false)=>{
    const res={status(n){this.n=n;return this;},set(){return this;},json(data){return {status:this.n||200,data};}};
    return gateway.launch({user:{sub:7,viewer},body:{code}},res,e=>{throw e});
  };
  assert.equal((await gateway.available()).size,0);
  assert.equal((await launch('rocket')).status,503);
  assert.equal(http.mock.callCount(),0);
  row.credentials_enc=sandbox.encrypt('example-secret','club_gateway');
  assert.deepEqual([...(await gateway.available()).keys()],['rocket']);
  assert.equal((await launch('wingo')).status,403);
  assert.equal((await launch('rocket',true)).status,403);
  assert.equal((await launch('rocket')).data.url,url);
  url='https://play.example.test.evil.example/';
  assert.equal((await launch('rocket')).status,503);
  row.status='inactive';
  assert.equal((await gateway.available()).size,0);
});
