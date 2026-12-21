const test=require('node:test');
const assert=require('node:assert/strict');
const express=require('express');
const {randomUUID}=require('node:crypto');
const {once}=require('node:events');

// Exercise the enabled settings route without a database, payments or scheduler.
test('Wingo admin settings with the enabled flag',async t=>{
  process.env.JWT_ACCESS_SECRET=randomUUID();
  process.env.JWT_REFRESH_SECRET=randomUUID();
  process.env.REAL_MONEY_ENABLED='true';
  const pool=require('./config/db');
  t.after(()=>pool.end());
  let saved;
  async function query(sql,args){
    if(sql.includes('FROM admin_permissions'))return [[{allowed:1}]];
    if(sql.includes('SELECT setting_value'))return [saved?[{setting_value:saved}]:[]];
    if(sql.includes('INSERT INTO site_settings'))saved=args[1];
    else if(sql.includes('FROM games'))return [[]];
    else if(!sql.includes('INSERT INTO audit_logs'))throw Error('Unexpected database call');
    return [{affectedRows:1}];
  }
  pool.query=query;
  pool.getConnection=async()=>({query,beginTransaction(){},commit(){},rollback(){},release(){}});
  const app=express();
  app.use(express.json());
  app.use('/admin',(req,res,next)=>{req.admin={id:1};next();},require('./src/routes/lottery').admin);
  const server=app.listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await once(server,'listening');
  const put=reward=>fetch('http://127.0.0.1:'+server.address().port+'/admin/wingo',{
    method:'PUT',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({enabled:true,timers:[60],reward,message:'Free play'})
  });
  assert.equal((await put(-1)).status,400);
  const response=await put(10);
  assert.equal(response.status,200);
  assert.equal((await response.json()).reward,10);
});
