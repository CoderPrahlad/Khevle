import {useState} from 'react';
import './Financials.css';

const money = n => Number(n).toLocaleString('en-IN',{style:'currency',currency:'INR'});
const count = n => Number(n).toLocaleString('en-IN');
const sum = (rows,key)=>rows.reduce((s,r)=>s+r[key],0);
const tones=['#6096ff','#27dcb1','#fe6577','#ffc55e'];

function Plot({rows,fields,colors,bars=false}){
  const [index,select]=useState(rows.length-1);
  const nums=rows.flatMap(r=>fields.map(k=>r[k]));
  const min=Math.min(0,...nums),max=Math.max(0,...nums);
  const y=v=>142-126*(v-min)/(max-min||1);
  const x=i=>68+454*i/(rows.length-1);
  const monthly=!!rows[0].month;
  const fmt=monthly?count:money;
  const label=r=>new Date(r.day||r.month+'-01').toLocaleDateString('en-US',{month:'short',...(monthly?{year:'2-digit'}:{day:'numeric'}),timeZone:'UTC'});
  return <><svg className="fin-plot" viewBox="0 0 550 170" aria-label={fields.join(' and ')}>
    {[0,1,2,3,4].map(i=>{
      const v=min+(max-min||1)*i/4,h=142-126*i/4;
      return <g key={i}><path d={'M58 '+h+'H542'} stroke="#424660"/>
        <text x="51" y={h+4} textAnchor="end">{v.toLocaleString('en-IN',{notation:'compact',maximumFractionDigits:1})}</text></g>
    })}
    {!bars&&<polyline points={rows.map((r,i)=>x(i)+','+y(r[fields[0]])).join(' ')} stroke={colors[0]} strokeWidth="2.5" fill="none"/>}
    {rows.map((r,i)=><g key={i} tabIndex={0} role="button" aria-label={label(r)+' '+fields.map(k=>k+' '+fmt(r[k])).join(', ')}
      onFocus={()=>select(i)} onPointerEnter={()=>select(i)} onClick={()=>select(i)}>
      {fields.map((k,j)=>bars?<rect key={k} x={x(i)-15+j*16} width="14" y={y(r[k])} height={Math.max(0,y(0)-y(r[k]))} rx="2" fill={colors[j]}/>:
        <circle key={k} cx={x(i)} cy={y(r[k])} r={index===i?5:3} fill={colors[j]} stroke="white"/>)}
      <text textAnchor="middle" x={x(i)} y="162">{label(r)}</text>
      <rect x={x(i)-26} y="4" width="52" height="164" fill="transparent"/>
    </g>)}
  </svg><div className="fin-key">{label(rows[index])} {fields.map((k,j)=><span key={k} style={{color:colors[j]}}>{k} {fmt(rows[index][k])}</span>)}</div></>;
}

export default function Financials({data,menu,go}){
  if(!data.financials)return <p role="status">Financial charts need the updated overview API.</p>;
  const {daily,monthly,totals:t}=data.financials,m=data.metrics,today=daily.at(-1);
  const users='Users',payments='Payment records',withdraw='Withdrawal Requests';
  const overview=[
    ['Total users',count(m.users),users],['Active users',count(m.active),users,'active'],
    ['Banned users',count(m.blocked),users,'blocked'],['Wallet balance',money(t.balance),users]
  ];
  const details=[
    ['Users joined today',count(data.series.at(-1).registrations),users],
    ["Today's recharge",money(today.deposits),payments,'approved'],
    ["Today's withdrawal",money(today.withdrawals),withdraw],['User balance',money(t.balance),users],
    overview[0],['Pending recharge',money(t.pendingAmount),payments,'pending'],
    ['Successful recharge',money(t.approvedAmount),payments,'approved'],['Total withdrawal',money(t.withdrawn),withdraw],
    ['Open withdrawal requests',count(t.requests),withdraw],["Today's bets",money(today.bets),'bets'],
    ["Today's winnings",money(today.wins),'wins'],["Today's profit",money(today.profit),'profit']
  ];
  const cards=(items,top=false)=><div className={'fin-cards stat-grid '+(top?'fin-top':'')}>{items.map(([title,value,dest,filter],i)=>{
    const ledger=['bets','wins','profit'].includes(dest);
    return <article key={title} style={{'--tone':tones[i%4]}}>
      <span>{title}</span><strong>{value}</strong>
      {ledger?<a href="#fin-history" onClick={()=>{document.getElementById('fin-history').open=true}}>See in detail →</a>:
        menu.some(([name])=>name===dest)&&<button onClick={()=>go(dest,filter)}>{top?'View details':'See in detail'} →</button>}
    </article>
  })}</div>;
  const total=today.bets+today.wins;
  return <div className="fin">
    {cards(overview,true)}
    <div className="fin-charts">
      <article><h3>Profit / Loss · 7 days <b>{money(sum(daily,'profit'))}</b></h3>
        <Plot rows={daily} fields={['profit']} colors={['#83aaff']}/></article>
      <article><h3>Today's performance</h3>
        <strong style={{color:today.profit<0?tones[2]:tones[1]}}>{money(today.profit)} {today.profit<0?'loss':today.profit>0?'profit':'net'}</strong>
        <div className="fin-ring" style={{background:total?'conic-gradient(#25d6a4 '+100*today.bets/total+'%,#ff665e 0)':'#50546b'}}/>
        <div className="fin-key"><span style={{color:tones[1]}}>● Bets {money(today.bets)}</span><span style={{color:tones[2]}}>● Winnings {money(today.wins)}</span></div>
      </article>
      <article><h3>Deposit vs withdrawal · 7 days</h3>
        <div className="fin-key"><span style={{color:tones[1]}}>Deposits {money(sum(daily,'deposits'))}</span><span style={{color:tones[2]}}>Withdrawals {money(sum(daily,'withdrawals'))}</span></div>
        <Plot rows={daily} fields={['deposits','withdrawals']} colors={tones.slice(1)} bars/></article>
      <article><h3>User growth · 6 months</h3>
        <strong style={{color:tones[3]}}>{count(sum(monthly,'registrations'))} new users</strong>
        <Plot rows={monthly} fields={['registrations']} colors={[tones[3]]}/></article>
    </div>
    {cards(details)}
    <details id="fin-history"><summary>Daily INR totals · Bets minus winnings · IST</summary>
      <table><thead><tr>{['Day','Bets','Winnings','Profit / loss','Deposits','Withdrawals'].map(k=><th key={k}>{k}</th>)}</tr></thead>
        <tbody>{daily.map(r=><tr key={r.day}><td>{r.day}</td>{['bets','wins','profit','deposits','withdrawals'].map(k=><td key={k}>{money(r[k])}</td>)}</tr>)}</tbody></table>
    </details>
  </div>;
}
