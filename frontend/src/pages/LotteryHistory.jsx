import {useState,useEffect} from 'react';
import {when} from '../../../shared/ist.mjs';
import client from '../api/client';
import {Period,numberColors} from './RoundEffects';
import {Faces} from './K3Dice';
import {duration} from './LotteryFrame';
import './LotteryHistory.css';

const sum = numbers=>numbers.reduce((a,b)=>a+b,0);

function Results({game,rows}) {
  const k3=game==='k3';
  const digits=game==='5d';
  return <table>
    <thead><tr><th>Period</th>
      {k3 ? <><th colSpan="3">Sum</th><th>Results</th></>
        : digits ? <><th>Result</th><th>Sum</th></>
        : <><th>Number</th><th>Big Small</th><th>Color</th></>}
    </tr></thead>
    <tbody>{rows.map(({closes_at,result})=>{
      const n=sum(result);
      const colors=numberColors(n);
      return <tr key={closes_at}>
        <td><Period ms={closes_at}/><small>{when(closes_at)}</small></td>
        {k3 ? <>
          <td>{n}</td><td>{n<11?'Small':'Big'}</td><td>{n%2?'Odd':'Even'}</td>
          <td><Faces values={result}/></td>
        </> : digits ? <>
          <td><span className="history-digits">{result.map((v,i)=><b key={i}>{v}</b>)}</span></td>
          <td><span className="five-total" aria-label={n+' '+(n<23?'Small':'Big')+' '+(n%2?'Odd':'Even')}>
            {n} <b>{n<23?'S':'B'}</b><b>{n%2?'O':'E'}</b>
          </span></td>
        </> : <>
          <td><b className={'history-number '+colors.join(' ')}>{n}</b></td>
          <td>{n<5?'Small':'Big'}</td>
          <td><span className="history-colors" role="img" aria-label={colors.join(' and ')}>
            {colors.map(color=><i key={color} className={color}/>)}
          </span></td>
        </>}
      </tr>;
    })}</tbody>
  </table>;
}

function Personal({rows,game}) {
  return <table>
    <thead><tr><th>Period</th><th>Pick</th><th>Match</th><th>Result</th></tr></thead>
    <tbody>{rows.map(row=><tr key={row.id??row.closes_at+'-'+row.seconds+'-'+row.choice}>
      <td><Period ms={row.closes_at}/><small>{duration(row.seconds)}</small></td>
      <td>{row.choice.replace(':',' ')}{row.submitted_at&&<small>{when(row.submitted_at)}</small>}</td>
      <td>{row.archived?'Archived':row.correct==null?'Pending':row.correct?'Correct':'Miss'}</td>
      <td>{row.result ? game==='k3'?<Faces values={row.result}/>:row.result.join(' ') : '—'}</td>
    </tr>)}</tbody>
  </table>;
}

function Chart({history,game,seconds,page}) {
  const [position,setPosition]=useState(0);
  const dice=game==='k3';
  const numbers=Array.from({length:dice?16:10},(_,i)=>dice?i+3:i);
  const values=history.map(({result})=>game==='5d'?result[position]:sum(result));
  const stats=numbers.map(n=>{
    let frequency=0,run=0,max=0;
    for(const value of values){
      run=value===n?run+1:0;
      if(run) frequency++;
      max=Math.max(max,run);
    }
    const misses=values.length-frequency;
    return [frequency?values.indexOf(n):values.length, Math.floor(misses/(frequency+1)), frequency, max];
  });
  const start=(page-1)*10;
  const rows=history.slice(start,start+10);
  const center=n=>(numbers.indexOf(n)+0.5)*100/numbers.length+'%';
  return <div className="draw-trend">
    {game==='5d' && <div className="trend-positions">{Array.from('ABCDE',(name,i)=>
      <button key={name} aria-pressed={position===i} onClick={()=>setPosition(i)}>{name}</button>)}</div>}
    <div className={dice?'trend-board dice-board':'trend-board'} style={{'--columns':numbers.length}}>
      <div className="trend-title"><span>Period</span><span>{dice?'Sum':'Number'}</span></div>
      <div className="trend-info"><span>Statistic</span><span>(last {history.length} Periods)</span></div>
      <div className="trend-stat"><span>{dice?'Winning Sums':'Winning Numbers'}</span>
        {numbers.map(n=><span key={n} className="trend-ring">{n}</span>)}</div>
      {['Missing','Avg missing','Frequency','Max consecutive'].map((label,i)=>
        <div className="trend-stat" key={label}><span>{label}</span>
          {stats.map((stat,j)=><span key={j}>{stat[i]}</span>)}</div>)}
      <div className="trend-rounds">
        {rows.map(({closes_at},i)=>{
          const value=values[start+i];
          const big=value>=(dice?11:5);
          return <div className="trend-row" key={closes_at}>
            <Period ms={closes_at} game={game} seconds={seconds}/>
            <div className="trend-track">
              {i+1<rows.length && <svg aria-hidden="true"><line x1={center(value)} y1="0" x2={center(values[start+i+1])} y2="100%" stroke="#ef2929"/></svg>}
              {numbers.map(n=><span key={n} className={'trend-ring'+(value===n?' hit '+numberColors(n)[0]:'')}>{n}</span>)}
            </div>
            <b className={'trend-ring '+(big?'big':'small')}>{big?'B':'S'}</b>
          </div>;
        })}
      </div>
    </div>
  </div>;
}

export default function LotteryHistory({game,seconds,history,mine,total,practice}) {
  const [tab,setTab]=useState('Game history');
  const [page,setPage]=useState(1);
  const [older,setOlder]=useState(null);
  const personal=tab==='My history';
  const count=personal?mine.length:tab==='Chart'?history.length:Math.min(500,total);
  const pages=Math.max(1,Math.ceil(count/10));
  const latest=history[0]?.closes_at;
  const request=tab==='Game history' && page>1 ? game+'-'+seconds+'-'+page+'-'+latest : null;

  useEffect(()=>{
    if (!request) return;
    const controller=new AbortController();
    client.get(practice?'/lottery/practice/'+game:'/lottery/'+game+'/history',{params:{seconds,page},signal:controller.signal,timeout:10000})
      .then(({data})=>setOlder({request,rows:data.rows}))
      .catch(()=>{if(!controller.signal.aborted) setOlder({request,error:true});});
    return ()=>controller.abort();
  },[game,seconds,page,request,practice]);

  const loading=request && older?.request!==request;
  const rows=personal ? mine.slice((page-1)*10,page*10)
    : request ? older?.rows : history.slice(0,10);
  return <section className="round-history" id="wg-history" aria-label="Round history">
    <div className="history-tabs">
      {['Game history','Chart','My history'].map(name=><button key={name} aria-pressed={tab===name}
        onClick={()=>{setTab(name);setPage(1);}}>{name}</button>)}
    </div>
    {loading ? <p>Loading results…</p>
      : request && older.error ? <p role="alert">Could not load this page. Try again.</p>
      : !rows?.length ? <p>{personal?'No predictions yet':'Waiting for the first result'}</p>
      : tab==='Chart' ? <Chart history={history} game={game} seconds={seconds} page={Math.min(page,pages)}/>
      : personal ? <Personal rows={rows} game={game}/> : <Results game={game} rows={rows}/>}
    <div className="history-pager">
      <button aria-label="Previous page" disabled={page===1} onClick={()=>setPage(page-1)}>‹</button>
      <span aria-live="polite">{page}/{pages}</span>
      <button aria-label="Next page" disabled={page>=pages || loading} onClick={()=>setPage(page+1)}>›</button>
    </div>
  </section>;
}
