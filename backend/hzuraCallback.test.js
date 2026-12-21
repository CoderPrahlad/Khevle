const test = require('node:test');
const assert = require('node:assert/strict');
const {createHmac,randomUUID} = require('node:crypto');
const express = require('express');
test('signed INR sandbox callbacks are isolated and replay safe',async t=>{
  const secret=randomUUID();
  const app=express();
  app.use('/api/casino/callback',require('./providers/hzuraCallback')({HZURA_SANDBOX_CALLBACK_SECRET:secret}));
  const server=app.listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await require('node:events').once(server,'listening');
  async function send(fields={},status=200,key=secret,age=0){
    const body=JSON.stringify({operation:'BALANCE',player_id:'sandbox-7',currency:'INR',...fields},null,2);
    const stamp=String(Math.floor(Date.now()/1000)-age);
    const signature=createHmac('sha256',key).update(stamp+'.'+body).digest('hex');
    const response=await fetch('http://127.0.0.1:'+server.address().port+'/api/casino/callback',{
      method:'POST',body,headers:{'content-type':'application/json','x-hzura-timestamp':stamp,'x-hzura-signature':signature}
    });
    assert.equal(response.status,status);
    return (await response.json()).balance;
  }
  await send({},401,'wrong');
  await send({},401,secret,310);
  await send({player_id:'7'},404);
  const bet={operation:'DEBIT',reason:'BET',amount:'10.00',transaction_id:'a'};
  const refund={...bet,operation:'ROLLBACK',reason:'REFUND',transaction_id:'b',reference_transaction_id:'a'};
  assert.equal(await send(bet),'9990.00');
  assert.equal(await send({...bet,operation:'CREDIT',reason:'WIN',transaction_id:'c'}),'10000.00');
  assert.equal(await send(bet),'9990.00');
  assert.equal(await send(refund),'10010.00');
  assert.equal(await send({...refund,transaction_id:'d'}),'10010.00');
  await send({...refund,transaction_id:'e',reference_transaction_id:'f'});
  await send({...bet,transaction_id:'f'},400);
  assert.equal(await send(),'10010.00');
});
