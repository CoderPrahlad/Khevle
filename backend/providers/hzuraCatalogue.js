const {readKey}=require('./hzuraKey');
const rateLimit=require('express-rate-limit');

function isLottery(game){
  const labels=[game.category,game.name,game.id,...(Array.isArray(game.categories)?game.categories:[]).flatMap(c=>[c?.id,c?.name])];
  return labels.some(value=>/lotter(y|ies)|lotto|\bwin[ _-]?go\b/i.test(value||'')||
    /^(k3|5d|trx|moto)$/i.test(value||''));
}

function card(g){
  const images=Array.isArray(g.images)?g.images:[];
  const image=images.find(i=>typeof i?.url==='string'&&/^https:\/\/(?:[a-z0-9-]+\.)*hzura\.com\//i.test(i.url));
  return {
    id:g.id,title:g.name,providerId:g.provider_id,
    provider:typeof g.provider_name==='string'?g.provider_name:g.provider_id,
    thumbnail:image?.url||null,demo:g.demo_support===true
  };
}

module.exports=function catalogue(env=process.env,send=fetch){
  const router=require('express').Router();
  const cache=new Map();
  async function load(query){
    const key=await readKey(env);
    if(!key)return {games:[],more:false};
    const response=await send('https://api-int.hzura.com/api/v1/casino/games?'+query,{
      headers:{Authorization:'Bearer '+key},redirect:'error',signal:AbortSignal.timeout(9000)
    });
    if(!response.ok)throw Error('Catalogue unavailable');
    const result=await response.json();
    if(!Array.isArray(result.data))throw Error('Invalid catalogue');
    const seen=new Set(),games=[];
    for(const g of result.data){
      if(typeof g?.id!=='string'||!g.id||typeof g.name!=='string'||!g.name||
        typeof g.provider_id!=='string'||seen.has(g.id)||isLottery(g))continue;
      seen.add(g.id);
      games.push(card(g));
    }
    const total=Number(result.pagination?.total??result.total);
    return {games,more:Number.isFinite(total)?Number(query.get('page'))*18<total:result.data.length===18};
  }

  router.get('/',rateLimit({windowMs:60000,max:60}),async(req,res)=>{
    const {page='1',search=''}=req.query;
    if(typeof page!=='string'||!/^[1-9]\d{0,5}$/.test(page)||typeof search!=='string'||search.length>100)
      return res.status(400).json({error:'Invalid game filter.'});
    const query=new URLSearchParams({page,limit:18});
    if(search.trim())query.set('search',search.trim());
    const tag=query.toString();
    let entry=cache.get(tag);
    if(!entry||entry.expires<=Date.now()){
      entry={expires:Date.now()+300000,result:load(query)};
      cache.set(tag,entry);
      if(cache.size>100)cache.delete(cache.keys().next().value);
    }
    try{res.json(await entry.result);}
    catch{
      cache.delete(tag);
      res.status(502).json({error:'HZURA games are temporarily unavailable.'});
    }
  });
  return router;
};
