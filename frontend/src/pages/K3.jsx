import LotteryHistory from './LotteryHistory';
import {CountdownCover, Period, RoundResults} from './RoundEffects';
import {useEffect, useState} from 'react';
import {useReducedMotion} from 'framer-motion';
import {Countdown, NumberBall} from './LotteryFrame';
import {DiceTray, Faces} from './K3Dice';
import './K3.css';

const patterns = {
  Pair: {label:'2 same', example:[4,4,2], hint:'Exactly two dice match', ways:90},
  Triple: {label:'3 same', example:[3,3,3], hint:'All three dice match', ways:6},
  'All different': {label:'Different', example:[1,3,5], hint:'Three different numbers', ways:120},
};
const sides = ['Small', 'Big', 'Even', 'Odd'];
// Number of ways to roll each total from 3 to 18 with three six-sided dice.
const ways = [1,3,6,10,15,21,25,27,27,25,21,15,10,6,3,1];
const probability = count => Number((100*count/216).toFixed(2))+'%';
function PredictionOptions({options,locked,choice,choose}) {
  const [tab,setTab] = useState('Total');
  const pattern = patterns[tab];
  const totals = options.Total.filter(item=>Number.isInteger(Number(item)));
  function pickButton(value,content,className) {
    const id = 'Total:'+value;
    return <button key={id} className={className} aria-pressed={choice===id}
      aria-label={'Predict '+value} onClick={()=>choose(id)}>{content}</button>;
  }

  return <>
    <div className="k3-tabs" role="group" aria-label="Prediction type">
      {['Total',...options.Pattern].map(key=><button key={key} aria-pressed={tab===key}
        onClick={()=>setTab(key)}>{patterns[key]?.label || key}</button>)}
    </div>
    <fieldset disabled={locked}>
      {pattern ? <div className="k3-pattern">
        <Faces values={pattern.example}/>
        <p>{pattern.hint} · {probability(pattern.ways)}</p>
        <button onClick={()=>choose('Pattern:'+tab)}>Predict {pattern.label}</button>
      </div> : <>
        <div className="k3-totals">
          {totals.map(n=>pickButton(n,<>
            <NumberBall number={n} color={n%2 ? '#ff4147' : '#18ba69'}/>
            <small>{probability(ways[n-3])}</small>
          </>))}
        </div>
        <div className="k3-sides">
          {sides.map(name=>pickButton(name,<>{name}<small>50%</small></>,'k3-'+name))}
        </div>
      </>}
    </fieldset>
  </>;
}

export default function K3({data,left,choice,locked,pick,message,choose,showRules}) {
  const {history,mine,options,enabled} = data;
  const reducedMotion = useReducedMotion();
  const [revealed,setRevealed] = useState(history[0]?.closes_at ?? 0);
  const latest = history[0]?.closes_at ?? 0;
  const landing = enabled && !reducedMotion && !data.waitingForRoll && latest>revealed ? latest : 0;
  useEffect(()=>{
    if (!enabled || reducedMotion) setRevealed(latest);
  },[enabled,reducedMotion,latest]);
  const closing = enabled && left<=5;
  // Keep this round out of the history and chart until the last die stops.
  const visibleHistory = landing ? history.filter(row=>row.closes_at<=revealed) : history;
  const visibleMine = landing ? mine.map(row=>row.seconds===data.seconds && row.closes_at===landing
    ? {...row,result:null,correct:null} : row) : mine;
  const status = !enabled ? 'Predictions paused by admin.'
    : pick ? 'Saved · '+pick.choice.replace(':',': ')+' · Choose another'
    : closing ? 'Round closing…' : '';

  return <>
    <section className="k3-panel" aria-label="K3 round">
      <div className="k3-round">
        <div>
          <div>Period <button onClick={showRules}>ⓘ How to play</button></div>
          <Period ms={data.closes_at}/>
        </div>
        <div>Time remaining<Countdown left={left}/></div>
      </div>
      <DiceTray last={history[0]} spinning={(closing || data.waitingForRoll) && !reducedMotion} landing={landing} onStop={setRevealed}/>
      {enabled && <div className="round-zone">
        <CountdownCover left={left}/>
        <PredictionOptions options={options} locked={locked} choice={choice} choose={choose}/>
      </div>}
      {status && <p role="status">{status}</p>}
      {message && <p role="alert">{message}</p>}
    </section>
    <RoundResults game="k3" name={data.name} mine={visibleMine}/>
    <LotteryHistory practice={data.practice} game="k3" seconds={data.seconds} history={visibleHistory} mine={visibleMine}
      total={Math.max(0,data.historyTotal-(landing?1:0))}/>
  </>;
}
