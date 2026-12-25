import {useNavigate} from 'react-router-dom';
import client from '../api/client';
import '../pages/Home.css';
import {useEffect,useRef,useState} from 'react';
import useAuthStore from '../store/authStore';
import {Art,useSite} from './Site';
import {noticeArt} from '../../../shared/noticeArt.mjs';
import HomeImage from './HomeImage';
import SandboxPreview,{activeDemo} from './SandboxPreview';

export const lotteryIds = new Set(['wingo','k3','5d','trx','moto']);

function GameNotice({game,onClose}) {
  const navigate=useNavigate();
  const token=useAuthStore(s=>!!s.accessToken);
  const viewer=useAuthStore(s=>s.user?.demo);
  const [status,setStatus]=useState('loading');
  const [entryInfo,setEntryInfo]=useState(null);
  const preview=status==='demo'||new URLSearchParams(window.location.search).get('hzura')==='demo';
  const dialog=useRef(null);
  useEffect(()=>{
    if(!preview && status!=='login' && status!=='deposit')return;
    const el=dialog.current;
    el.showModal();
    return ()=>el.close();
  },[preview,status]);
  const closeRef=useRef(onClose);
  closeRef.current=onClose;
  useEffect(()=>{
    if(status!=='unavailable')return;
    const timer=setTimeout(()=>closeRef.current(),2500);
    return ()=>clearTimeout(timer);
  },[status]);
  useEffect(()=>{
    if(preview)return;
    setStatus('loading');
    const controller=new AbortController();
    const {signal}=controller;
    async function open(){
      try {
        const {data}=await client.get('/games',{signal,timeout:10000});
        const entry=data.categories.flatMap(c=>c.games).find(g=>g.slug===game.id);
        if(signal.aborted)return;
        setEntryInfo(entry);
        if(!entry?.launchable&&!entry?.depositPrompt&&!viewer&&!lotteryIds.has(game.id)){
          const demo=await activeDemo(game.id,signal).catch(()=>false);
          if(signal.aborted)return;
          if(demo)return setStatus('demo');
        }
        if(!entry?.launchable)return setStatus(entry?.depositPrompt&&!lotteryIds.has(game.id)&&!viewer?'deposit':'unavailable');
        if(viewer)return setStatus('unavailable');
        if(!token)return setStatus('login');
        const result=await client.post('/games/launch',{code:game.id},{signal,timeout:15000});
        if(!signal.aborted)window.location.assign(result.data.url);
      } catch { if(!signal.aborted)setStatus('unavailable'); }
    }
    open();
    return ()=>controller.abort();
  },[game.id,token,viewer,preview]);
  if(!preview && (status==='loading'||status==='unavailable'))return <div role="status"
    style={{position:'fixed',bottom:100,left:'50%',transform:'translateX(-50%)',background:'#202450',color:'white',padding:'12px 18px',borderRadius:14,zIndex:9999,width:'max-content',maxWidth:'90vw'}}>
    {status==='loading'?'Opening game…':'Game unavailable. Please try again later.'}
    <button style={{marginLeft:12}} aria-label="Close" onClick={onClose}>×</button>
  </div>;
  return <dialog ref={dialog} className="club-notice game-notice" aria-labelledby="game-title" onCancel={onClose}>
    <h2 id="game-title">{entryInfo?.name || game.title}</h2>
    <div aria-live="polite">
      <div className="notice-cover">
        <HomeImage id={game.artId || game.id} upload={game.thumbnail || entryInfo?.thumbnail}/>
      </div>
      {preview?<SandboxPreview key={game.id} game={game}/>:status==='deposit'?<><small>GAME UNAVAILABLE</small>
        <p>A wallet deposit is optional and won’t unlock this game.</p>
      </>:<p>{status==='login'?'Sign in to play.':'Checking game availability…'}</p>}
    </div>
    {!preview&&status==='deposit'&&<button onClick={()=>token?navigate('/wallet?amount=1000'):navigate('/login',{state:{walletDeposit:true}})}>Deposit ₹1,000</button>}
    {!preview&&status==='login'&&<button onClick={()=>navigate('/login',{state:{launchGame:game.id}})}>Sign in</button>}
    <button className="game-dismiss" onClick={onClose}>Close</button>
  </dialog>;
}

export default function ClubNotice({game,onClose}){
  return game?<GameNotice game={game} onClose={onClose}/>:<Welcome onClose={onClose}/>;
}

function Welcome({onClose}){
  const userId=useAuthStore(s=>s.user?.id);
  const {site,bannerArt}=useSite();
  const [slots]=useState(()=>['welcome','invite'].filter(slot=>{
    if(site?.custom&&!bannerArt?.[slot])return false;
    try { return localStorage.getItem(`khelv-hide-${userId}-${slot}`)!=='1'; }
    catch { return true; }
  }));
  const [index,setIndex]=useState(0);
  const slot=slots[index];
  if(!slot)return null;
  return <Promo key={slot} slot={slot} storageKey={`khelv-hide-${userId}-${slot}`}
    onClose={onClose} onNext={slots[index+1]?()=>setIndex(index+1):null}/>;
}

function Promo({slot,storageKey,onClose,onNext}){
  const ref=useRef(null);
  const [hidden,setHidden]=useState(false);
  const [failed,setFailed]=useState(false);
  const invite=slot==='invite';
  function toggle(event){
    const checked=event.target.checked;
    try {
      if(checked)localStorage.setItem(storageKey,'1');
      else localStorage.removeItem(storageKey);
      setHidden(checked);
      setFailed(false);
    } catch { setFailed(true); }
  }
  const {bannerArt}=useSite();
  const artwork=bannerArt?.[slot];
  const code=useAuthStore(s=>s.user?.referral_code);
  const title=invite?'Invite friends':'Welcome to KHELV CLUB';
  useEffect(()=>{
    const dialog=ref.current;
    const before=document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow='hidden';
    return ()=>{dialog.close();document.body.style.overflow=before;};
  },[]);
  return <dialog className="promo-notice" ref={ref} aria-label={title} onCancel={onClose}>
    <div className="promo-poster" aria-live="polite">
      <Art key={slot+artwork} src={artwork} alt={title}
        fallback={<img src={noticeArt[slot]} alt={invite?'Invite friends and referral rewards':'Welcome and first deposit bonus'}/>}/>
      <button type="button" aria-label={onNext?'Confirm and view Invite Friends':'Confirm and close'}
        onClick={onNext||onClose}/>
    </div>
    {invite&&code&&<p>Your invitation code <strong>{code}</strong></p>}
    <label className="promo-hide">
      <input type="checkbox" checked={hidden} onChange={toggle}/>
      Don’t show this again
    </label>
    {failed&&<p role="alert">Couldn’t save your preference.</p>}
  </dialog>;
}
