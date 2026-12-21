import {useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {MemberPage, Loading, Panel, Tile, useRemote, coins, when} from '../components/Member';
import Logo from '../components/Logo';
import {Published} from '../components/Site';
import './Activity.css';

const titles = {
  history:'Bonus details', events:'Activity awards', weekly:'Weekly rewards',
  daily:'Attendance bonus', gift:'Gifts', welcome:'First gift'
};
const banners = [
  ['club', 'KHELV CLUB', 'K3', 'Play K3', 'K3 · Three dice challenge'],
  ['weekly', 'WEEKLY', 'ACTIVITY', 'View details', 'Weekly rewards'],
  ['daily', 'DAILY', 'CHECK-IN', 'View details', 'Attendance bonus']
];

function ActivityPanel({view, close, data, format}) {
  const [phase, setPhase] = useState('active');
  const events = data.events.filter(e => view === 'events' || (view === 'gift' ? e.type === 'promo' : e.type === view));
  const filtered = events.filter(e => e.phase === phase);
  return <Panel title={titles[view]} onClose={close}>
    {view === 'history' ? <>
      {data.claims.length ? data.claims.map(c => <div key={c.id} className="member-line">
        <span>{c.name}<small>{when(c.created_at)}</small></span>
        <b className="credit">+{format(c.amount)}</b>
      </div>) : <p>No rewards recorded yet.</p>}
    </> : <>
      {view === 'events' && <Published section="activities"/>}
      {events.length > 0 && <div className="member-filters">
        {['active','upcoming','expired'].map(f => <button key={f} aria-pressed={phase === f} onClick={() => setPhase(f)}>{f}</button>)}
      </div>}
      {filtered.map(e => <article className="member-line" key={e.id}>
        <span>{e.name}<small>{e.description}</small>
          {e.valid_from && <small>Starts {when(e.valid_from)}</small>}
          {e.valid_to && <small>Ends {when(e.valid_to)}</small>}
        </span>
      </article>)}
      {!filtered.length && <p>{view === 'gift' ? 'Gift code redemption is unavailable.' :
        'No ' + phase + ' ' + titles[view].toLowerCase() + ' available.'}</p>}
      {filtered.length > 0 && <p>Reward claims are closed.</p>}
    </>}
  </Panel>;
}

export default function Activity() {
  const [params, setParams] = useSearchParams();
  const view = params.get('view');
  const show = name => setParams(name ? {view:name} : {}, {replace:true});
  const state = useRemote('/club/activity', 20000);
  const data = state.data;
  const format = amount => data.demo ? coins(amount) + ' demo coins' : '₹' + coins(amount);

  return <div className="club-activity"><MemberPage title={<Logo/>}>
    <Loading state={state}/>
    {data && <>
      <section className="activity-summary">
        {!data.demo && <aside className="activity-credit">
          Available bonus<strong>{format(data.available)}</strong>
          <small>Non-withdrawable. Covers up to 10% of each lottery bet.</small>
          <small>Join with an invite code for &#8377;50. The inviter earns &#8377;15 in cash.</small>
        </aside>}
        <div><span>Today’s bonus<strong>{format(data.today)}</strong></span>
          <span>Total bonus<strong>{format(data.total)}</strong></span></div>
        <button onClick={() => show('history')}>Bonus details</button>
      </section>
      <div className="activity-shortcuts">
        <Tile title="Activity awards" icon="medal" onClick={() => show('events')}/>
        <Tile title="Invitations" icon="member" to="/promotion"/>
        <Tile title="Reward history" icon="wallet" onClick={() => show('history')}/>
        <Tile title="Weekly rewards" icon="trophy" onClick={() => show('weekly')}/>
        <Tile title="First gift" icon="gift" onClick={() => show('welcome')}/>
      </div>
      <div className="activity-pair">
        <button onClick={() => show('gift')}>
          <img src="/images/activity/gifts.webp" alt=""/>
          <b>Gifts</b><span>Check gift availability and redemption details.</span>
        </button>
        <button onClick={() => show('daily')}>
          <img src="/images/activity/attendance.webp" alt=""/>
          <b>Attendance bonus</b><span>See the latest daily check-in activities.</span>
        </button>
      </div>
      <div className="activity-posters">
        {banners.map(([id,top,bottom,action,caption]) => {
          const content = <>
            <div><img src={'/images/activity/'+id+'.webp'} alt=""/>
              <span>{top}<strong>{bottom}</strong><em>{action} ›</em></span>
            </div>
            <b>{caption}</b>
          </>;
          return id === 'club' ? <Link key={id} to="/game/k3">{content}</Link>
            : <button key={id} onClick={() => show(id)}>{content}</button>;
        })}
      </div>
      {Object.hasOwn(titles,view) && <ActivityPanel key={view} view={view} close={() => show('')} data={data} format={format}/>}
    </>}
  </MemberPage></div>;
}
