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

function Chart({history,game}) {
  const counts={};
  for (const {result} of history) {
    const n=sum(result);
    counts[n]=(counts[n] || 0)+1;
  }
  const totals=game==='k3'?Array.from({length:16},(_,i)=>i+3):Object.keys(counts);
  return <div className="history-chart">
    <h3>Result frequency · Last {history.length} rounds</h3>
    {totals.map(n=><div key={n}>
      <span>{n}</span><meter min={0} max={history.length} value={counts[n] || 0} aria-label={'Total '+n}/>
      <b>{counts[n] || 0}</b>
    </div>)}
  </div>;
}

export default function LotteryHistory({game,seconds,history,mine,total,practice}) {
  const [tab,setTab]=useState('Game history');
  const [page,setPage]=useState(1);
  const [older,setOlder]=useState(null);
  const personal=tab==='My history';
  const count=personal?mine.length:Math.min(500,total);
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
      : tab==='Chart' ? <Chart history={history} game={game}/>
      : personal ? <Personal rows={rows} game={game}/> : <Results game={game} rows={rows}/>}
    {tab!=='Chart' && <div className="history-pager">
      <button aria-label="Previous page" disabled={page===1} onClick={()=>setPage(page-1)}>‹</button>
      <span aria-live="polite">{page}/{pages}</span>
      <button aria-label="Next page" disabled={page>=pages || loading} onClick={()=>setPage(page+1)}>›</button>
    </div>}
  </section>;
}
