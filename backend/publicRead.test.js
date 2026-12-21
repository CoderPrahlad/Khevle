const test=require('node:test');
const assert=require('node:assert/strict');
const publicRead=require('./services/publicRead');

test('public requests share pending work and refresh after expiry',async()=>{
  let calls=0;
  const handler=publicRead(async()=>++calls,0);
  const values=[];
  const read=()=>handler({}, {json:value=>values.push(value)});
  await Promise.all([read(),read(),read()]);
  await read();
  assert.deepEqual(values,[1,1,1,2]);
});

test('failed reads are retried and successful reads are reused',async()=>{
  let calls=0;
  const handler=publicRead(async()=>{
    if (++calls===1) throw Error('offline');
    return calls;
  });
  const read=()=>handler({}, {json:value=>assert.equal(value,2)});
  await assert.rejects(read(),/offline/);
  await read();
  await read();
  assert.equal(calls,2);
});
