const test=require('node:test');
const assert=require('node:assert/strict');
const express=require('express');
const catalogue=require('./providers/hzuraCatalogue');

test('HZURA catalogue lists non-lottery titles without exposing credentials or launch data',async t=>{
  const env={HZURA_SANDBOX_API_KEY:'hz_int_'+require('node:crypto').randomUUID()};
  const app=express();
  const calls=[];
  app.use(catalogue(env,async(url,options)=>{
    const query=new URL(url).searchParams;
    calls.push(query);
    assert.equal(options.headers.Authorization,'Bearer '+env.HZURA_SANDBOX_API_KEY);
    if(query.get('search')==='offline')return new Response('',{status:403});
    const game={id:'spr-1',name:'Aviator',provider_id:'Spribe',demo_support:true,
      images:[{url:'https://cdn.hzura.com/card.webp'}],token:env.HZURA_SANDBOX_API_KEY};
    return Response.json({pagination:{total:20},data:[
      game,game,{...game,id:'2',categories:[{id:'LOTTERY'}]},
      {...game,id:'3',name:'Win Go'},{...game,id:'4',category:'Casino/Lotto'},
      {...game,id:'5',name:'Table',demo_support:false,images:[{url:'https://hzura.com.invalid/img'}]}
    ]});
  }));
  const server=app.listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await require('node:events').once(server,'listening');
  const get=path=>fetch('http://127.0.0.1:'+server.address().port+'/'+path);
  const list=await (await get('')).json();
  assert.equal(list.more,true);
  assert.deepEqual(list.games.map(g=>[g.id,g.demo,g.thumbnail]),[
    ['spr-1',true,'https://cdn.hzura.com/card.webp'],['5',false,null]
  ]);
  assert.ok(!JSON.stringify(list).includes(env.HZURA_SANDBOX_API_KEY));
  await get('');
  assert.equal(calls.length,1);
  assert.equal((await (await get('?page=2&search=A%26B')).json()).more,false);
  assert.equal(calls[1].get('search'),'A&B');
  assert.equal((await get('?page=-1')).status,400);
  assert.equal((await get('?search=offline')).status,502);
});
