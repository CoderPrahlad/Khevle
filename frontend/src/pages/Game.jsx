import {LogoSpinner} from '../components/TabTransition';
import ClubNotice,{lotteryIds} from '../components/ClubNotice';

import useWallet from '../store/walletStore';
import useAuthStore from '../store/authStore';
import {useState,useEffect} from 'react';
import {useNavigate,useParams} from 'react-router-dom';
import {motion,useReducedMotion} from 'framer-motion';
import {MemberPage,Loading,useRemote,errorText} from '../components/Member';
import {sections} from '../data/games';
import Lottery from './Lottery';
import Arcade,{arcadeCodes} from './Arcade';
import client from '../api/client';
import './Practice.css';

function shuffle(items){
  const result=[...items];
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}
function Practice({game}){
  const reduced=useReducedMotion();
  const art=sections.flatMap(s=>s.games).find(g=>g.id===game.slug);
  const reels=/^s[1-6]$|^fortune$/.test(game.slug);
  const tap=['football','cricket','cricketx','tennis','rocket','aviator','chicken','crash'].includes(game.slug);
  const icons=[art?.icon||'⚡','🌙','☀️','⭐','🪐','🌈'];
  const [deck]=useState(()=>shuffle([...icons,...icons]));
  const [open,flip]=useState([]);
  const [matched,mark]=useState([]);
  const [hits,score]=useState(0);
  const [spot,move]=useState(()=>Math.floor(Math.random()*9));
  const [faces,spin]=useState(icons.slice(0,3));
  const [rolling,roll]=useState(false);
  const [status,set]=useState('');
  const [busy,wait]=useState(false);
  const [moves,count]=useState(0);
  const finished=reels?moves===5&&!rolling:tap?moves===10:matched.length===12;
  useEffect(()=>{
    if(open.length!==2)return;
    const id=setTimeout(()=>{
      if(deck[open[0]]===deck[open[1]])mark(prev=>prev.concat(open));
      flip([]);
    },420);
    return ()=>clearTimeout(id);
  },[open,deck]);
  useEffect(()=>{
    if(!rolling)return;
    function random(){spin(Array.from({length:3},()=>icons[Math.floor(Math.random()*icons.length)]));}
    const id=setInterval(random,90);
    const end=setTimeout(()=>{clearInterval(id);random();roll(false);},reduced?0:750);
    return ()=>{clearInterval(id);clearTimeout(end);};
  },[rolling]);
  useEffect(()=>{
    if(reels&&moves&&!rolling)score(n=>n+3-new Set(faces).size);
  },[rolling]);
  async function save(){
    wait(true);set('');
    try {await client.post('/club/practice',{code:game.slug});set('Saved to game history.');}
    catch(err){set(errorText(err));}finally{wait(false);}
  }
  return <section className="member-box practice" style={{'--tint':art?.from || '#3844ad'}}>
    <h2>{reels?'Match the reels':tap?'Target challenge':'Memory pairs'}</h2>
    <p>{reels?'Spin five times. Each repeated symbol scores one point.':tap?'Find the moving symbol in ten taps. Every tap counts.':'Turn over two cards at a time. Find all six matching pairs.'}</p>
    <div className={reels?'practice-reels':'practice-grid'}>
      {reels?faces.map((icon,i)=><motion.div key={i} animate={{rotateX:rolling&&!reduced?360:0}} transition={{duration:.65}}>{icon}</motion.div>):
        tap?Array.from({length:9},(_,i)=><button key={i} disabled={finished} aria-label={i===spot?'Target':'Empty'} onClick={()=>{
          count(moves+1);if(i===spot)score(hits+1);
          move((spot+1+Math.floor(Math.random()*8))%9);
        }}>{spot===i?icons[0]:''}</button>):
          deck.map((icon,i)=>{
            const visible=matched.includes(i)||open.includes(i);
            return <motion.button key={i} aria-label={visible?icon:'Card '+(i+1)} disabled={visible||open.length===2}
              animate={{rotateY:visible&&!reduced?360:0}} data-visible={visible}
              onClick={()=>{flip([...open,i]);if(open.length)count(moves+1);}}>{visible?icon:'?'}</motion.button>;
          })}
    </div>
    <strong aria-live="polite">{moves} {reels?'spins':tap?'taps':'moves'} · {reels||tap?hits+' points':matched.length/2+' / 6 pairs'}</strong>
    {reels&&!finished&&<button className="member-primary" disabled={rolling} onClick={()=>{count(moves+1);roll(true);}}>Spin</button>}
    {finished&&<>
      <h2>Round complete</h2>
      {status && <p role="status">{status}</p>}
      {!status.startsWith('Saved') && <button className="member-primary" disabled={busy} onClick={save}>Save to game history</button>}
    </>}
    <small>Free practice · No coin cost or prizes</small>
  </section>;
}
function PracticePage({id}){
  const state=useRemote('/games');
  const game=state.data?.categories.flatMap(c=>c.games).find(g=>g.slug===id);
  const [round,restart]=useState(0);
  return <MemberPage title={game?.name||'Practice'}>
    <Loading state={state}/>
    {game?<>{arcadeCodes.has(game.slug)?<Arcade game={game} key={round}/>:<Practice game={game} key={round}/>}<button className="member-outline" onClick={()=>restart(round+1)}>New round</button></>:
      state.data&&<p className="p-5">This game is unavailable.</p>}
  </MemberPage>;
}
export default function Game() {
  const {id}=useParams();
  const navigate=useNavigate();
  const demoWallet = useWallet(s => s.data?.demo);
  const viewer = useAuthStore(s => !!s.accessToken && (!!s.user?.demo || !!demoWallet));
  const signedIn = useAuthStore(s => Boolean(s.accessToken));
  const currency = useWallet(s => s.data?.currency);
  const realMoney = lotteryIds.has(id) && signedIn && !viewer && currency === 'INR';
  const walletError = useWallet(s => s.error);
  if (lotteryIds.has(id) && signedIn && !currency) {
    return <div className="draw-open">
      <button onClick={() => navigate('/')}>&lsaquo; Home</button>
      {walletError ? <p role="alert">{walletError} <button onClick={useWallet.getState().reload}>Retry</button></p>
        : <LogoSpinner/>}
    </div>;
  }
  if (lotteryIds.has(id)) return (
    <Lottery key={id + (realMoney ? 'INR' : viewer)} game={id}
      practice={!viewer && !realMoney} realMoney={realMoney}/>
  );
  const game=sections.flatMap(section=>section.games).find(g=>g.id===id);
  return <ClubNotice game={{id,title:game?.title||'Game unavailable'}} onClose={()=>navigate('/',{replace:true})}/>;
}
