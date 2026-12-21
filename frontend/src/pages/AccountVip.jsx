import {useState, useRef, useEffect} from 'react';
import {Avatar, Loading, useRemote, errorText, when, coins} from '../components/Member';
import client from '../api/client';
import useWallet from '../store/walletStore';
import AccountIcon from '../components/AccountIcon';
import './AccountVip.css';

const money = value => '\u20b9' + coins(value);
const benefits = [['level','Level up rewards','gift'], ['monthly','Monthly reward','coins']];

export default function AccountVip({user}) {
  const state = useRemote('/club/vip', 60000);
  const {data} = state;
  const [tab,setTab] = useState('History');
  const [selected,select] = useState(null);
  const [all,expand] = useState(false);
  const [busy,setBusy] = useState('');
  const [message,say] = useState('');
  const track = useRef(null);
  const level = data?.level;
  const index = selected ?? level;
  useEffect(() => {
    const row = track.current;
    const item = row?.children[index];
    if (item) row.scrollLeft = item.offsetLeft - (row.clientWidth - item.clientWidth)/2;
  }, [index]);
  if (!data) return <Loading state={state}/>;
  const tier = data.tiers[index];
  async function receive(reward) {
    if (busy || !reward) return;
    setBusy(reward.key);
    say('');
    try {
      const result = await client.post('/club/vip/claim', {key:reward.key});
      say(money(result.data.received) + ' credited to your INR wallet.');
      useWallet.getState().reload();
    } catch (err) { say(errorText(err)); }
    finally { state.reload(); setBusy(''); }
  }
  return <div className="ac-vip-page">
    <div className="av-hero">
      <div className="av-person">
        {user.avatar_url ? <Avatar id={user.avatar_url}/> : <img src="/images/navigation/default-avatar.webp" alt=""/>}
        <div>
          <span className="ac-vip"><AccountIcon name="badge" size={27}/><b>VIP{level}</b></span>
          <strong>{user.nickname || 'Member ' + user.public_id}</strong>
        </div>
      </div>
      <div className="av-summary">
        <div><b>{data.exp.toLocaleString('en-IN')} EXP</b>My experience</div>
        <div><b>{data.disabled ? 'Inactive' : data.days + ' days'}</b>Next monthly payout</div>
      </div>
    </div>
    <div className="av-content">
      <p className="av-banner">{data.disabled ? 'VIP rewards require a real INR account.' : 'Monthly rewards open on the 1st at 2:00 AM IST.'}</p>
      <div className="av-carousel" ref={track} onScroll={e=>{
        const row = e.currentTarget;
        const center = row.scrollLeft + row.clientWidth/2;
        const closest = [...row.children].findIndex(el => Math.abs(el.offsetLeft + el.clientWidth/2 - center) < el.clientWidth/2);
        if (closest >= 0 && closest !== index) select(closest);
      }}>
        {data.tiers.map(t=>{
          const reached = t.id <= level;
          const pct = t.exp ? Math.min(100, Math.floor(data.exp*100/t.exp)) : 100;
          return <section className="av-tier" key={t.id}>
            <AccountIcon name="badge" size={82}/>
            <h2>VIP{t.id} <em>{reached ? 'Achieved' : 'Locked'}</em></h2>
            <small>{t.id === level ? 'Current membership' : t.exp.toLocaleString('en-IN')+' EXP'}</small>
            <div>Level progress <span>{pct}%</span></div>
            <div className="av-track"><i style={{width:pct+'%'}}/></div>
            {reached ? 'Level unlocked' : (t.exp-data.exp).toLocaleString('en-IN')+' EXP remaining'}
          </section>;
        })}
      </div>
      <div className="av-dots">{data.tiers.map(t=><button key={t.id} aria-pressed={t.id===index} onClick={()=>select(t.id)}>VIP{t.id}</button>)}</div>
      <section className="av-benefits">
        <h2><AccountIcon name="vip"/> VIP{index} Benefits</h2>
        {benefits.map(([kind,name,art])=><div key={kind} className="av-row">
          <img src={'/images/account/'+art+'.webp'} alt=""/>
          <div>{name}<small>{kind==='level'?'Once per level':'Once per month'}</small></div>
          <span>{money(tier[kind])}</span>
        </div>)}
        <div className="av-row"><AccountIcon name="payout" size={38}/> Rebate rate<span>{tier.rebateBps/100}%</span></div>
      </section>
      <section className="av-benefits">
        <h2><AccountIcon name="badge"/> My benefits</h2>
        <div className="av-art">{benefits.map(([kind,name,art])=>{
          const reward = data.claims.find(c=>c.kind===kind);
          return <div key={kind}>
            <img src={'/images/account/'+art+'.webp'} alt=""/>
            <strong>{name}</strong>
            <small>{reward ? 'VIP'+reward.level+' '+money(reward.amount) : 'No reward due'}</small>
            <button disabled={!reward || !!busy} onClick={()=>receive(reward)}>{busy && busy===reward?.key?'Receiving...':'Receive'}</button>
          </div>;
        })}</div>
        {message && <p role="status">{message}</p>}
      </section>
      <div className="av-tabs">{['History','Rules'].map(name=><button key={name} aria-pressed={name===tab} onClick={()=>setTab(name)}>{name}</button>)}</div>
      {tab==='History' ? <>
        {!data.history.length && <p>No VIP rewards received yet.</p>}
        {data.history.slice(0,all?undefined:4).map(h=><article key={h.id} className="av-record">
          <b>{money(h.amount)}</b><strong>Successfully received</strong>{h.note}<small>{when(h.created_at)}</small>
        </article>)}
        {data.history.length>4 && <button className="av-more" onClick={()=>expand(!all)}>{all?'Show less':'View All'}</button>}
      </> : <div className="av-rules">
        <p>Each &#8377;1 staked from your INR wallet on lottery games earns 1 EXP. Bonus stakes and practice rounds do not earn EXP. Levels do not expire.</p>
        <p>Receive each level reward once, starting with the lowest unclaimed level. All VIP rewards go to your INR wallet.</p>
        <p>At 2 AM IST on the first of each month, your level determines your monthly reward. The rebate uses the previous cycle's cash stakes. Claim before the next cycle starts.</p>
      </div>}
    </div>
  </div>;
}
