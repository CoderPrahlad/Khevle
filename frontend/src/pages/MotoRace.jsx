import {useState} from 'react';
import {Link} from 'react-router-dom';
import {when} from '../../../shared/ist.mjs';
import {Period,CountdownSound,RoundResults} from './RoundEffects';
import RaceBike from './RaceBike';
import './MotoRace.css';

const ranks=['1st','2nd','3rd'];
const colors=['#fb383e','#4964ff','#ffab20','#22ca64','#27a4ff','#ab49ff','#b86531','#04cbb9','#8fc1e6','#ff7537'];
const numbers=colors.map((_,i)=>i+1);
const fmt=n=>Number(n).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const clock=n=>String(n).padStart(2,'0');

function Ball({n}) {
  return <span className="mr-ball" style={{'--paint':colors[n-1]}}><b>{n}</b></span>;
}

function Banner({children}){
  return <h2>{children}<RaceBike color="#bc64ff" number={7}/></h2>;
}
function Podium({row}){
  return <div className="mr-podium"><Period ms={row.closes_at}/>{row.result.map((n,i)=><span key={i}>{ranks[i]} <b style={{background:colors[n-1]}}>{n}</b></span>)}</div>;
}
export default function MotoRace({data,left,locked,choose,busy,balance,notice,changeTimer,picks}) {
  const [rank,setRank]=useState('1st');
  const [bike,setBike]=useState(2);
  const [count,more]=useState(10);
  const {history,mine,seconds,closes_at,practice,demo}=data;
  const races=history.slice(0,100);
  const option=(r,n,body)=><button key={n} aria-label={r+' '+n} disabled={locked||picks.some(p=>p.choice===r+':'+n)}
    onClick={()=>choose(r+':'+n)}>{body}</button>;
  return <main className="mr">
    <header><Link to="/" aria-label="Back">‹</Link>Moto Racing
      <select aria-label="Race duration" disabled={busy} value={seconds} onChange={e=>changeTimer(Number(e.target.value))}>
        {data.timers.map(s=><option key={s} value={s}>{s===seconds?'✓ ':''}{s<60?s+' sec':s/60+' min'}</option>)}
      </select>
    </header>
    <div className="mr-clock"><Period ms={closes_at}/><div>Time remaining<strong>{clock(Math.floor(left/60))}:{clock(left%60)}</strong></div>
      <CountdownSound enabled={data.enabled} left={left} period={closes_at}/></div>
    <div className="mr-stage">
      <div className="mr-list">{numbers.map(n=><button aria-label={'Bike '+n} key={n} aria-pressed={bike===n} onClick={()=>setBike(n)}><RaceBike color={colors[n-1]} number={n}/></button>)}</div>
      <div className="mr-rider" key={bike}><RaceBike color={colors[bike-1]} number={bike} rider/></div>
      <div className="mr-stats"><b>NO.{bike}</b>{races.length===1?'Last race':'Last '+races.length+' races'}
        {ranks.map((r,i)=>{
          const hits=races.filter(row=>row.result[i]===bike).length;
          return <div key={r}>{r} <strong>{hits}</strong><i style={{width:Math.min(47,hits*3)+'%'}}/></div>;
        })}
      </div>
    </div>
    {history.length?<details className="mr-results"><summary><Podium row={history[0]}/></summary>
      <div>{races.slice(1).map(row=><Podium key={row.closes_at} row={row}/>)}</div></details>:<p>Waiting for the first race</p>}
    <aside>{!data.enabled?'Racing unavailable':notice||(locked?'Selections closed':(practice?'Practice points':demo?'Demo balance':'INR wallet')+' · '+fmt(balance))}</aside>
    <section><Banner>Betting Area</Banner><div className="mr-panel">
      <nav>{ranks.map(r=><button key={r} aria-pressed={rank===r} onClick={()=>setRank(r)}>{r} Number</button>)}</nav>
      <p>Select {rank} number <strong>(Odds 9X)</strong></p>
      <div className="mr-balls">{numbers.map(n=>option(rank,n,<Ball n={n}/>))}</div>
      {['Odd','Big'].map((a,i)=>{
        const b=i?'Small':'Even';
        return <div className="mr-group" key={a}><h3>{a} or {b}</h3>
          <p>Select the rank number as {i?'Big (6 & over) or Small (under 6)':'odd or even'}</p>
          {ranks.map(r=><div className="mr-pair" key={r}><b>{r}</b>{[a,b].map(n=>option(r,n,<>{n}<small>2X</small></>))}</div>)}
        </div>;
      })}
    </div></section>
    <section><Banner>My history</Banner><div className="mr-panel">
      {!mine.length&&<p>No selections yet</p>}
      {mine.slice(0,count).map(item=>{
        const [r,n]=item.choice.split(':');
        return <div className="mr-entry" key={item.id??item.closes_at+item.choice}>{r}
          {Number(n)?<Ball n={n}/>:<b>{n}</b>}
          <div><Period ms={item.closes_at}/><small>{when(item.submitted_at||item.closes_at)}</small></div>
          <div>{item.archived?'Archived':item.correct==null?'Pending':item.correct?'Win':'Loss'}<small>{fmt(item.points??item.stake)}</small></div>
        </div>;
      })}
      {mine.length>count&&<button onClick={()=>more(count+10)}>Show more</button>}
    </div></section>
    <RoundResults game="moto" name={data.name} mine={mine}/>
  </main>;
}
