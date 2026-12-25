const {randomUUID}=require('node:crypto');
const base='https://api-int.hzura.com/api/v1/casino';

// Admin-only demo adapter. Never forward client wallet, mode or player fields.
module.exports=function sandbox(can,env=process.env,send=fetch){
  const api=require('express').Router();
  const sessions=new Map();
  function discard(id){
    clearTimeout(sessions.get(id)?.timer);
    sessions.delete(id);
  }
  const {readKey,valid}=require('./hzuraKey');
  async function request(key,path,body){
    const response=await send(base+path,{
      method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(10000),
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined
    });
    const result=await response.json().catch(()=>null);
    if(!response.ok){
      const code=result?.error?.code||result?.error||result?.code;
      const reason=code==='ip_not_allowed'?'Check Render outbound IPs against the HZURA allowlist.':
        response.status===401?'Check the sandbox API key.':
        response.status===403?'Check key permissions and outbound IP allowlist.':
        response.status===429?'Rate limited. Retry later.':'Check sandbox service availability.';
      throw Object.assign(Error(),{diagnostic:'HZURA '+path.split('?')[0].split('/')[1]+' HTTP '+response.status+'. '+reason});
    }
    if(!result||(body?typeof result.url!=='string':!Array.isArray(result.data)))
      throw Object.assign(Error(),{diagnostic:'Unexpected HZURA response format.'});
    return result;
  }
  function handle(action,fn){
    return async(req,res)=>{
      res.set('Cache-Control','no-store');
      if(req.admin.readOnly)return res.sendStatus(403);
      const id=req.sid;
      if(!id)return res.sendStatus(403);
      for(const [sid,s] of sessions)if(s.expires<=Date.now())discard(sid);
      if(action==='stop'){
        discard(id);
        return res.json({active:false});
      }
      const session=sessions.get(id);
      if(action==='status')return res.json({active:!!session,providers:session?.providers||[]});
      if(action!=='start'&&!session)return res.status(409).json({error:'Start the sandbox first.'});
      try{
        const manual=action==='start'?req.body?.sandboxKey:session?.manual;
        if(manual!==undefined&&(typeof manual!=='string'||!valid(manual)))
          return res.status(400).json({error:'Enter a sandbox API key starting with hz_int_.'});
        const key=manual||await readKey(env).catch(()=>{
          throw Object.assign(Error(),{diagnostic:'Cannot read saved key. Check database and PROVIDER_KEY_BASE64 or enter a session key.'});
        });
        if(!key)return res.status(503).json({error:'Configure the HZURA sandbox API key first.'});
        await fn(req,res,(path,body)=>request(key,path,body),session,manual);
      }catch(e){
        res.status(502).json({error:e.diagnostic||(e.name==='TimeoutError'?'HZURA timed out. Retry later.':
          e.message==='fetch failed'?'Server could not connect to api-int.hzura.com.':'Unexpected HZURA sandbox response.')});
      }
    };
  }
  api.use(can('providers.manage'));
  api.get('/status',handle('status'));
  api.post('/stop',handle('stop'));
  api.post('/start',handle('start',async(req,res,request,session,manual)=>{
    const {data}=await request('/providers');
    const providers=data.filter(p=>typeof p?.id==='string'&&p.id.trim()&&typeof p.name==='string').map(({id,name})=>({id,name}));
    if(!providers.length)return res.status(409).json({error:'No providers enabled for this key.'});
    discard(req.sid);
    if(sessions.size>=100)discard(sessions.keys().next().value);
    const entry={manual,providers,expires:Date.now()+30*60000,games:new Map()};
    const sid=req.sid;
    sessions.set(sid,entry);
    entry.timer=setTimeout(()=>discard(sid),30*60000).unref();
    res.json({active:true,providers});
  }));
  api.get('/games',handle('games',async(req,res,request,{games,providers})=>{
    const {provider,search=''}=req.query;
    const page=Number(req.query.page||1);
    if(!providers.some(p=>p.id===provider)||typeof provider!=='string'||!provider||provider.length>200||typeof search!=='string'||
      search.length>100||!Number.isSafeInteger(page)||page<1)return res.status(400).json({error:'Invalid game filter.'});
    const query=new URLSearchParams({provider,page,limit:30,currency:'INR'});
    if(search.trim())query.set('search',search.trim());
    const result=await request('/games?'+query);
    const items=[];
    for(const g of result.data){
      if(g.provider_id!==provider||typeof g.name!=='string'||typeof g.id!=='string'||
        !/[a-z0-9]/i.test(g.id))continue;
      if(g.demo_support!==true){
        items.push({id:g.id,name:g.name,ticket:null});
        continue;
      }
      const ticket=randomUUID();
      games.set(ticket,{admin:req.admin.id,id:g.id,expires:Date.now()+300000});
      if(games.size>1000)games.delete(games.keys().next().value);
      items.push({id:g.id,ticket,name:g.name});
    }
    const total=Number.isFinite(result.total)?result.total:Number(result.pagination?.total);
    res.json({games:items,more:Number.isFinite(total)?page*30<total:result.data.length===30});
  }));
  api.post('/launch',handle('launch',async(req,res,request,{games})=>{
    const game=games.get(req.body?.ticket);
    if(!game||game.admin!==req.admin.id||game.expires<=Date.now()){
      return res.status(400).json({error:'Refresh the sandbox game list first.'});
    }
    const result=await request('/games/'+encodeURIComponent(game.id)+'/launch',{
      player_id:'sandbox-'+req.admin.id,currency:'INR',mode:'demo',
      ...(env.RENDER_EXTERNAL_URL?{return_url:new URL('/?hzura=demo',env.RENDER_EXTERNAL_URL).href}:{}),
      device:req.body.device==='mobile'?'mobile':'desktop'
    });
    const url=new URL(result.url);
    if(url.protocol!=='https:'||url.username||url.password)throw Error('Invalid URL');
    res.json({url:url.href});
  }));
  return api;
};
