const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const {once} = require('node:events');
const limits = require('./services/requestLimits');

test('shared network keeps separate account, puzzle and signed API budgets', async t => {
  process.env.JWT_ACCESS_SECRET = require('node:crypto').randomUUID();
  const app = express();
  app.use(express.json());
  app.use('/api', limits.api);
  for (const [route,field,max] of [['auth','phone',10],['admin','email',5]]) {
    app.post('/api/'+route+'/login',limits.login(field,max),(req,res)=>res.sendStatus(req.body.ok?200:401));
  }
  app.get('/api/auth/puzzle',limits.puzzle,(_,res)=>res.sendStatus(200));
  app.get('/api/data',(_,res)=>res.sendStatus(200));
  const server = app.listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await once(server,'listening');
  async function request(path,headers={},body) {
    const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{
      method:body?'POST':'GET', headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)
    });
    await res.text();
    return res.status;
  }
  for (const [route,field,max] of [['auth','phone',10],['admin','email',5]]) {
    const login=(id,ok=false)=>request(route+'/login',{}, {[field]:id,ok});
    for(let i=0;i<max;i++) assert.equal(await login('Viewer1'),401);
    assert.equal(await login(' viewer1 '),429);
    assert.equal(await login('Viewer2',true),200);
    for(let i=0;i<45;i++) assert.equal(await login('Other'+i,true),200);
    for(let i=0;i<max*3;i++) assert.equal(await login('Fail'+i),401);
    assert.equal(await login('Next'),429);
  }
  const puzzle=id=>request('auth/puzzle',{'X-Puzzle-Client':id.repeat(32)});
  for(let i=0;i<16;i++) assert.equal(await puzzle('a'),200);
  assert.equal(await puzzle('a'),429);
  assert.equal(await puzzle('b'),200);
  const token=sub=>({Authorization:'Bearer '+jwt.sign({sub,sid:1,role:'user'},process.env.JWT_ACCESS_SECRET)});
  const one=token(1);
  for(let i=0;i<120;i++) assert.equal(await request('data',one),200);
  assert.equal(await request('data',one),429);
  assert.equal(await request('data',token(2)),200);
  assert.equal(await request('data'),200);
});
