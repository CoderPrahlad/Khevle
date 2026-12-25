import {useEffect,useRef,useState} from 'react';
import {useRemote,Loading} from './Member';
import SandboxPreview from './SandboxPreview';

function Details({game,close}){
  const dialog=useRef(null);
  useEffect(()=>{
    const el=dialog.current;
    el.showModal();
    return ()=>el.close();
  },[]);
  return <dialog ref={dialog} className="club-notice game-notice" aria-labelledby="hzura-title" onCancel={close}>
    <h2 id="hzura-title">{game.title}</h2>
    <div>
      <div className="notice-cover"><Cover game={game}/></div>
      {game.demo?<SandboxPreview game={game}/>:<p>{game.provider} · Demo unavailable</p>}
      <button className="game-dismiss" onClick={close}>Close</button>
    </div>
  </dialog>;
}

function Cover({game}){
  const [failed,setFailed]=useState(false);
  if(!game.thumbnail||failed)return <span style={{display:'block',textAlign:'center',fontWeight:800,fontSize:13,padding:'0 6px 22%',overflowWrap:'anywhere'}}>{game.provider}</span>;
  return <img alt="" src={game.thumbnail} loading="lazy" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>;
}

export default function HzuraGames(){
  const [page,setPage]=useState(1);
  const [search,setSearch]=useState('');
  const [selected,select]=useState(null);
  const panel=useRef(null);
  const state=useRemote('/games/hzura?'+new URLSearchParams({page,search}));
  const {data}=state;
  function move(next){
    setPage(next);
    if(panel.current.getBoundingClientRect().top<0)panel.current.scrollIntoView();
  }
  return <section id="sec-hzura" ref={panel} className="club-panel">
    <div className="club-section-title">
      <h2>HZURA Games</h2>
      <button disabled={page===1} onClick={()=>move(page-1)} aria-label="Previous HZURA games">‹</button>
      <span aria-live="polite">{page}</span>
      <button disabled={!data?.more} onClick={()=>move(page+1)} aria-label="Next HZURA games">›</button>
    </div>
    <form style={{display:'flex',gap:8,padding:12}} onSubmit={e=>{
      e.preventDefault();
      setSearch(e.currentTarget.elements.query.value.trim());
      setPage(1);
    }} onReset={()=>{setSearch('');setPage(1);}}>
      <input type="search" name="query" placeholder="Search HZURA games" aria-label="Search HZURA games"
        maxLength={100} style={{flex:1,minWidth:0,background:'#11194b',borderRadius:8,padding:8}}/>
      <button>Search</button>
      {search&&<button type="reset">Clear</button>}
    </form>
    <Loading state={state}/>
    {data&&!data.games.length&&<p className="p-5">{data.more?'No matching games on this page. Try the next page.':'No games found.'}</p>}
    <div className="grid grid-cols-3">
      {data?.games.map(game=><button key={game.id} type="button" className="club-card"
        style={{'--from':'#24358c','--to':'#4057d7'}} aria-haspopup="dialog" onClick={()=>select(game)}>
        <Cover game={game}/>
        {game.demo&&<small className="club-tag">DEMO</small>}
        <strong>{game.title}</strong>
      </button>)}
    </div>
    {selected&&<Details game={selected} close={()=>select(null)}/>}
  </section>;
}
