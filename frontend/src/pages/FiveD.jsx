import {useState} from 'react';
import {Countdown} from './LotteryFrame';
import {Period,CountdownCover,RoundResults} from './RoundEffects';
import './FiveD.css';

const positions=[...'ABCDE'];
export default function FiveD({data,left,locked,choose,showRules,message,children,selected}){
  const [group,setGroup]=useState('A');
  const result=data.history[0]?.result;
  const total=result?.reduce((a,b)=>a+b,0);
  const options=data.options[group]||[];
  const choice=item=>{
    const id=group+':'+item;
    const used=data.mine.some(p=>p.seconds===data.seconds&&p.closes_at===data.closes_at&&p.choice===id);
    const digit=/^\d$/.test(item);
    return <button type="button" key={id} aria-label={group+' '+item} disabled={locked||used}
      aria-pressed={used||selected.includes(id)} onClick={()=>choose(id)}>
      <b>{item}</b>{!data.practice&&<small>{digit?'9X':'2X'}</small>}
    </button>;
  };
  return <>
    <section className="five-results" aria-label="Last result">
      <span>Lottery<br/>results</span>
      {positions.map((key,i)=><div key={key}><b>{result?.[i]??'–'}</b>{key}</div>)}
      <span>=</span><b>{total??'–'}</b>
    </section>
    <section className="five-board">
      <div className="five-period">
        <div>Period <button onClick={showRules}>ⓘ How to play</button><Period ms={data.closes_at}/></div>
        <div>Time remaining<Countdown left={left}/></div>
      </div>
      <div className="five-reels" aria-label="Previous draw">
        {positions.map((key,i)=><div key={key} data-active={group===key}><b>{result?.[i]??'–'}</b></div>)}
      </div>
      <div className="five-tabs" role="group" aria-label="Digit or sum">
        {[...positions,'Sum'].map(key=><button type="button" key={key} aria-pressed={key===group}
          onClick={()=>setGroup(key)}>{key.toUpperCase()}</button>)}
      </div>
      {data.enabled?<div className="round-zone">
        <CountdownCover left={left}/>
        <div className="five-sides">{options.filter(x=>isNaN(Number(x))).map(choice)}</div>
        <div className="five-digits">{options.filter(x=>!isNaN(Number(x))).map(choice)}</div>
      </div>:<p>Predictions paused by admin.</p>}
      {message&&<p role="status">{message}</p>}
    </section>
    {children}
    <RoundResults game="5d" name={data.name} mine={data.mine}/>
  </>;
}