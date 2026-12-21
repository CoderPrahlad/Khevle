import {Link} from 'react-router-dom';
import {useLanguage,LanguageList} from '../Language';
import AccountIcon from '../components/AccountIcon';
import './AccountHub.css';

const games={wingo:'WinGo',k3:'K3','5d':'5D',trx:'TRX WinGo',moto:'Moto Racing'};
const tones=['#66aaff','#54dfbc','#c59aff','#ffb75e','#ff8298'];
const rate=a=>a.rounds>a.pending+a.archived?Math.round(a.wins*100/(a.rounds-a.pending-a.archived)):null;
function Statistics({rows,loading,failed,retry,open,demo}){
  const {t,lang}=useLanguage();
  const amount=n=>(demo?'◉ ':'₹')+Number(n).toLocaleString(lang.id+'-IN',{maximumFractionDigits:2});
  if(loading)return <div className="hub-hero" role="status">{t('Game statistics')} …</div>;
  const total={rounds:0,wins:0,pending:0,archived:0,staked:0,earned:0};
  for(const row of rows)for(const key of Object.keys(total))total[key]+=row[key];
  const names={rounds:'Bets',wins:'Wins',pending:'Pending',staked:'Staked',earned:'Winnings'};
  const figures=(row,keys)=><dl>{keys.map(k=><div key={k}><dt>{t(names[k])}</dt><dd>{['staked','earned'].includes(k)?amount(row[k]):row[k]}</dd></div>)}</dl>;
  return <>
    {failed.length>0&&<div className="hub-error" role="alert">{failed.join(', ')} <button onClick={retry}>{t('Retry')} ↻</button></div>}
    {rows.length>0&&<section className="hub-hero">
      <div className="hub-summary"><div><small>{t('Net')} · {t('Winnings')} − {t('Staked')}</small>
        <b>{amount(total.earned-total.staked)}</b></div>
        <div className="hub-ring" style={{'--rate':(rate(total)||0)+'%'}}><strong>{rate(total)==null?'—':rate(total)+'%'}</strong></div></div>
      {figures(total,['rounds','wins','pending'])}
      <small>{t('Win rate')} · {t('Settled bets only')}</small>
    </section>}
    {rows.length>0&&<small>{t('Latest 100 bets per game')}</small>}
    {!rows.length&&!failed.length&&<div className="hub-hero">{t('No entries yet')}</div>}
    {rows.map((row,i)=><article key={row.game} style={{'--tone':tones[i]}}>
      <div className="hub-summary"><strong>{games[row.game]}</strong><span>{t('Wins')} {row.wins}/{row.rounds-row.pending-row.archived}</span></div>
      <div className="hub-track"><div style={{width:(rate(row)||0)+'%'}}/></div>
      {figures(row,['rounds','staked','earned'])}
    </article>)}
    <button className="hub-link" onClick={()=>open('Game history')}>{t('Game history')} <b>›</b></button>
  </>;
}
const steps=[
  ['Home','Open a game on Home. Check the rules and round timer before choosing.','/'],
  ['Wallet','Check the wallet type and total before confirming. Demo coins have no cash value.','/wallet?from=account'],
  ['Game history','Check results by round in Game history. Compare debits and credits in Transaction history.'],
  ['Support','Send the round or order ID to support. Never share your password or OTP.']
];
export default function AccountHub({view,site,open,...stats}){
  const {t}=useLanguage();
  if(view==='Language')return <LanguageList/>;
  if(view==='Game statistics')return <div className="hub"><Statistics {...stats} open={open}/></div>;
  const link=(key,icon)=><button key={key} className="hub-link" onClick={()=>open(key)}>
    <AccountIcon name={icon} size={23}/>{t(key)}<b>›</b></button>;
  return <div className="hub">
    <section className="hub-hero">
      <AccountIcon name={view==='Guide'?'guide':'about'} size={40}/>
      <b>{site?.title||'KHELV CLUB'}</b>
      <p>{t('Manage your profile, review your games and track your wallet in one place.')}</p>
    </section>
    {view==='Guide'?<>
      {steps.map(([key,body,path],i)=><article key={key} style={{'--tone':tones[i]}}>
        <strong>0{i+1}　{t(key)}</strong><p>{t(body)}</p>
        {path?<Link to={path}>{t(key)} →</Link>:<button onClick={()=>open(key)}>{t(key)} →</button>}
      </article>)}
      {link('Transaction history','transaction')}
    </>:<>
      {link('Guide','guide')}{link('Game statistics','chart')}
      {link('Terms','settings')}{link('Privacy','about')}{link('Support','support')}
      {site?.social&&<a className="hub-link" href={site.social} target="_blank" rel="noopener noreferrer">{site.title||'KHELV CLUB'} ↗</a>}
      <article><strong>{t('Privacy')}</strong><p>{t(steps[3][1])}</p></article>
    </>}
  </div>;
}
