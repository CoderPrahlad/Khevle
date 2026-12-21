import {useEffect,useState} from 'react';
import {api} from './api';

const base='/studio/hzura-sandbox';
export default function HzuraSandbox(){
  const [providers,setProviders]=useState([]);
  const [provider,select]=useState('');
  const [search,setSearch]=useState('');
  const [list,setList]=useState(null);
  const [busy,setBusy]=useState(true);
  const [key,setKey]=useState('');
  const [error,setError]=useState('');
  const [launch,setLaunch]=useState(null);
  function reset(items=[]){
    setProviders(items);
    select(items[0]?.id||'');
    setList(null);
    setLaunch(null);
    setSearch('');
  }
  useEffect(()=>{
    const controller=new AbortController();
    api(base+'/status',{signal:controller.signal}).then(data=>{
      if(!controller.signal.aborted)reset(data.providers);
    }).catch(e=>{if(!controller.signal.aborted)setError(e.message);})
      .finally(()=>{if(!controller.signal.aborted)setBusy(false);});
    return ()=>controller.abort();
  },[]);
  async function run(task){
    setBusy(true);
    setError('');
    setLaunch(null);
    try{await task();}catch(e){if(e.status===409)reset();setError(e.message);}finally{setBusy(false);}
  }
  function connect(){
    run(async()=>{
      const body=!providers.length&&key.trim()?{sandboxKey:key.trim()}:{};
      setKey('');
      const data=await api(base+(providers.length?'/stop':'/start'),{method:'POST',body});
      reset(data.providers);
    });
  }
  function load(page){
    run(async()=>{
      setList(null);
      const result=await api(base+'/games?'+new URLSearchParams({provider,search,page}));
      setList({...result,page});
    });
  }
  function prepare(game){
    run(async()=>{
      const {url}=await api(base+'/launch',{method:'POST',body:{
        ticket:game.ticket,device:matchMedia('(pointer: coarse)').matches?'mobile':'desktop'
      }});
      setLaunch({name:game.name,url});
    });
  }
  return <section className="surface">
    <h3>HZURA sandbox · INR</h3>
    <p>All enabled providers. Only demo games can launch. No wallet transactions. Access lasts 30 minutes for this admin session.</p>
    <div className="dash-tools">
      {!providers.length && <label>Sandbox API key (optional, this session only)
        <input type="password" name="hzura-sandbox-key" autoComplete="new-password" disabled={busy} maxLength={167}
          placeholder="Leave blank to use saved key" value={key} onChange={e=>setKey(e.target.value)}/>
      </label>}
      <button disabled={busy} onClick={connect}>{providers.length?'Stop sandbox':'Start sandbox'}</button>
      {!!providers.length && <>
        <a href="/?hzura=demo" style={{color:'#99dbff'}}>Preview homepage demos ↗</a>
        <select aria-label="Sandbox provider" disabled={busy} value={provider} onChange={e=>{
          select(e.target.value);setList(null);setLaunch(null);setSearch('');
        }}>{providers.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select>
        <input aria-label="Game name" placeholder="Game name" disabled={busy} maxLength={100}
          value={search} onChange={e=>{setSearch(e.target.value);setList(null);setLaunch(null);}}/>
        <button disabled={busy} onClick={()=>load(1)}>Find games</button>
      </>}
    </div>
    {error && <p role="alert">{error}</p>}
    {busy && <p role="status">Contacting sandbox…</p>}
    {launch && <p><a href={launch.url} target="_blank" rel="noopener noreferrer">Open {launch.name} demo ↗</a></p>}
    {list && <>
      {!list.games.length && <p>No games on this page.</p>}
      <div className="dash-tools">{list.games.map(g=>
        <button key={g.id} disabled={busy||!g.ticket} onClick={()=>prepare(g)}>{g.name}{!g.ticket&&' (Demo unavailable)'}</button>)}</div>
      <div className="dash-tools">
        <button disabled={busy||list.page===1} onClick={()=>load(list.page-1)}>Previous</button>
        Page {list.page}
        <button disabled={busy||!list.more} onClick={()=>load(list.page+1)}>Next</button>
      </div>
    </>}
  </section>;
}
