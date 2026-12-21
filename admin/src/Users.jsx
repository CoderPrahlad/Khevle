import Apk from './Apk';
import {Profile,ProfileMenu,profilePages,NavIcon} from './Workspace';
import './Workspace.css';
import {useEffect,useRef,useState} from 'react';
import {api} from './api';
import Content from './Content';
import Lottery from './Lottery';
import PaymentSettings from './PaymentSettings';
import Access from './Access';
import Settings,{HomeArt} from './Settings';
import './Dashboard.css';
import Financials from './Financials';
import ThemeControl from './ThemeControl';

import Support from './Support';

import UserProfile from './UserProfile';

import AdminBrand from './AdminBrand';
import './Branding.css';


const groups = [
  [
    'Overview',
    ['Dashboard', 'reports.view'],
    ['Users', 'users.view'],
    ['Login activity', 'users.view', 'sessions']
  ],
  [
    'Game studio',
    ['Game management', 'games.manage', 'games'],
    ['Game categories', 'games.manage', 'game_categories'],
    ['Game providers', 'providers.manage'],
    ['API integrations', 'providers.manage'],
    ['Lottery demos', 'games.manage'],
    ['Game activity', 'users.view', 'plays']
  ],
  [
    'Appearance',
    ['Site logo', 'site.manage'],
    ['Splash screen', 'announcements.manage'],
    ['Home banners', 'announcements.manage', 'banners'],
    ['Android APK', 'owner']
  ],
  [
    'Records',
    ['Payment records', 'records.view'],
    ['Withdrawal Requests', 'withdrawals.view'],
    ['Transaction reports', 'records.view'],
    ['Verification settings', 'owner']
  ],
  [
    'Administration',
    ['Theme Control', 'site.manage'],
    ['Administrators', 'owner'],
    ['Roles & permissions', 'owner']
  ],
  [
    'Support',
    ['Customer Service', 'users.view'],
    ['Users Feedback', 'users.view'],
    ['Live Chat', 'users.view'],
    ['Telegram', 'users.view'],
    ['Go to Website', 'users.view']
  ]
];

const labels={users:'Registered users',active:'Active users',blocked:'Suspended users',joined:'New registrations',games:'Configured games',enabled:'Enabled games',disabled:'Unavailable games',connected:'Connected providers',pending:'Pending records',approved:'Approved records',rejected:'Rejected records',tickets:'Open tickets'};
const money=n=>Number(n).toLocaleString('en-IN',{style:'currency',currency:'INR'});
import {when as date,dateIST} from '../../shared/ist.mjs';
export function download(rows,name){
  if(!rows?.length)return;
  const cell=x=>{let s=String(x??'');if(/^[\s=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
  const keys=Object.keys(rows[0]);
  const csv=[keys,...rows.map(r=>keys.map(k=>k==='day'?dateIST(r[k]):k.endsWith('_at')&&r[k]?date(r[k]):r[k]))].map(r=>r.map(cell).join(',')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv'}));
  a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
export function useApi(path,period=0){
  const [v,bump]=useState(0),[state,set]=useState({});
  useEffect(()=>{
    if(!path)return;
    let stop=false,timer;
    async function load(){
      try{const data=await api(path);if(!stop)set({data,path});}
      catch(e){if(!stop)set({error:e.message,path});}
      if(period&&!stop)timer=setTimeout(load,period);
    }
    load();return ()=>{stop=true;clearTimeout(timer);};
  },[path,v,period]);
  return {...(state.path===path?state:{}),reload:()=>bump(n=>n+1)};
}
export function Load({state}){return state.error?<button className="error" onClick={state.reload}>{state.error} · Retry</button>:!state.data?<p role="status">Loading…</p>:null;}
export function Pager({page,set,total,limit=20}){
  return <div className="dash-tools"><button disabled={page<=1} onClick={()=>set(page-1)}>‹ Previous</button>
    {page} / {Math.max(1,Math.ceil(total/limit))} · {total} records
    <button disabled={page*limit>=total} onClick={()=>set(page+1)}>Next ›</button></div>;
}
function Chart({series}){
  const max=Math.max(1,...series.flatMap(r=>[r.registrations,r.records]));
  return <section className="surface"><h3>Daily activity</h3><div className="dash-legend">● Registrations <span>● Payment references</span></div>
    <svg className="timeline" viewBox="0 0 580 204" role="img" aria-label="Registrations and payment records by day">
      {[0,1,2,3,4].map(i=><g key={i}><line x1="35" x2="563" y1={18+i*39} y2={18+i*39} stroke="#343d6e"/><text x="2" y={22+i*39}>{+(max*(4-i)/4).toFixed(2)}</text></g>)}
      {['records','registrations'].map((k,i)=>{
        const x=j=>36+j*520/(series.length-1),y=r=>174-r[k]*156/max;
        return <g key={k} color={i?'#62a5ff':'#36e1be'}>
          <polyline fill="none" stroke="currentColor" strokeWidth="3" points={series.map((r,j)=>x(j)+','+y(r)).join(' ')}/>
          {series.map((r,j)=><g key={r.day}><circle cx={x(j)} cy={y(r)} r={series.length>30?2:4} fill="currentColor"><title>{dateIST(r.day)} · {r[k]} {k}</title></circle>
            {!i&&j%Math.ceil(series.length/7)===0&&<text x={x(j)-12} y={199}>{dateIST(r.day).slice(0,5)}</text>}</g>)}
        </g>;
      })}
    </svg></section>;
}
const bannerTime = new Intl.DateTimeFormat('en-GB',{
  timeZone:'Asia/Kolkata',day:'2-digit',month:'short',year:'numeric',
  hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
});

function DashboardCredit(){
  const [now,setNow]=useState(()=>new Date());
  useEffect(()=>{
    const timer=setInterval(()=>setNow(new Date()),1000);
    return ()=>clearInterval(timer);
  },[]);
  return <a className="dashboard-credit" href="https://youtu.be/5vHTwiCGoyA?si=jJKWb-PxH9LOyONs"
    target="_blank" rel="noopener noreferrer">
    <span>⚡ Advanced Admin Panel</span>
    <time dateTime={now.toISOString()}>{bannerTime.format(now).replace(', ',' | ')} IST</time>
    <b><span aria-hidden="true">&lt;/&gt;</span> PRESENTED BY CODER PRAHLAD ↗</b>
  </a>;
}

function Overview({state,days,setDays,go,menu,readOnly}){
  const d=state.data;
  if(!d)return <Load state={state}/>;
  const m=d.metrics,n=m.approved+m.rejected+m.pending;
  const targets={users:'Users',active:'Users',blocked:'Users',games:'Game management',connected:'Game providers',approved:'Payment records',pending:'Payment records',rejected:'Payment records',tickets:'Customer Service'};
  const cards=(from,to)=>(      <div className="stat-grid">{Object.entries(labels).slice(from,to).map(([key,label],i)=><article key={key} style={{'--tone':['#6096ff','#27dcb1','#fe6577','#ffc55e'][i%4]}}>
        <span>{label}</span><strong>{Number(m[key]).toLocaleString('en-IN')}</strong><small>{key==='joined'?'Last '+days+' days':'Current total'}</small>
        {targets[key]&&menu.some(([module])=>module===targets[key])&&<button onClick={()=>go(targets[key],key)}>View details →</button>}</article>)}</div>
);
  const percent=x=>n?100*x/n:0;
  return <>
    <Financials data={d} go={go} menu={menu}/>
    <div className="dash-tools"><select aria-label="Date range" value={days} onChange={e=>setDays(e.target.value)}>{[7,14,30,90].map(v=><option key={v} value={v}>Last {v} days</option>)}</select>
      <button onClick={state.reload}>Refresh</button>{!readOnly&&<button onClick={()=>download(d.series,'daily-activity')}>Export daily CSV</button>}</div>
    <>
      {!d.financials && cards(0,4)}
      <div className="dash-charts"><Chart series={d.series}/><section className="surface"><h3>Payment verification</h3>
        <div className="dash-ring" style={{background:n?'conic-gradient(#35dcba '+percent(m.approved)+'%,#ff657a 0 '+percent(m.approved+m.rejected)+'%,#ffbe55 0)':'#343d6e'}}><b>{n}</b></div>
        <div className="dash-legend"><span>● Approved {m.approved}</span> <em>● Rejected {m.rejected}</em> <b>● Pending {m.pending}</b></div></section></div>
      {cards(4)}
    </>
    <section className="surface"><h3>System health</h3>
      <p>API · {d.api}　 Database · {d.database}　 Server uptime · {Math.floor(d.uptime/60)} min</p>
      {d.jobs.map(j=><p key={j.name}>{j.name} · {j.status} · Last success {j.last_success?date(j.last_success):'—'} {j.error_code} · {j.failures} consecutive failures</p>)}
    </section>
  </>;
}
function Receipt({id}) {
  const [show,setShow]=useState(false);
  const state=useApi(show?'/deposits/'+id+'/proof':null);
  return <>
    <button onClick={()=>setShow(!show)}>{show?'Close proof':'View screenshot'}</button>
    {show&&<dialog open style={{position:'fixed',inset:0,margin:'auto',zIndex:1000,padding:12}}>
      <button onClick={()=>setShow(false)}>Close</button>
      <Load state={state}/>
      {state.data && <img style={{maxWidth:'85vw',maxHeight:'75vh'}} src={state.data.image} alt="Payment screenshot"/>}
    </dialog>}
  </>;
}

function MemberPassword({user,onClose}){
  const dialog=useRef(null);
  const [visible,setVisible]=useState(false);
  const [status,setStatus]=useState('');
  const [error,setError]=useState('');
  const busy=status==='saving',done=status==='saved';
  const min=user.viewer_id?12:8;
  useEffect(()=>{
    const el=dialog.current;
    el.showModal();
    return ()=>el.close();
  },[]);
  async function submit(event){
    event.preventDefault();
    if(busy||done)return;
    const form=event.currentTarget;
    const {newPassword,confirmPassword}=Object.fromEntries(new FormData(form));
    if(!newPassword.trim()||newPassword.length<min||newPassword.length>64||new TextEncoder().encode(newPassword).length>72)
      return setError('Use '+min+'–64 characters, up to 72 UTF-8 bytes.');
    if(newPassword!==confirmPassword)return setError('Passwords do not match.');
    setError('');
    setVisible(false);
    setStatus('saving');
    try{
      await api('/operations/members/'+user.id+'/password',{
        method:'POST',body:JSON.stringify({newPassword,confirmPassword})
      });
      form.reset();
      setStatus('saved');
    }catch(err){
      setStatus('');
      setError(err.status && err.status<500?err.message:'Could not confirm the password change. Check your connection.');
    }
  }
  return <dialog ref={dialog} aria-labelledby="member-password-title"
    onCancel={event=>{event.preventDefault();if(!busy)onClose();}}
    style={{margin:'auto',width:'min(430px,92vw)',maxHeight:'90dvh',padding:24,border:'1px solid #40538a',borderRadius:20,
      color:'#edf2ff',background:'linear-gradient(145deg,#1b2957,#0d1531 70%)',boxShadow:'0 25px 80px #020619aa,0 0 0 100vmax #030615aa'}}>
    <h2 id="member-password-title" style={{margin:'0 0 14px',fontSize:21}}>Change password</h2>
    <div style={{padding:'12px 14px',background:'#0b1430',borderRadius:12,overflowWrap:'anywhere'}}>
      <strong>{user.nickname||'Member'}</strong>
      <div style={{color:'#a8bef6',marginTop:4}}>User ID · {user.public_id}</div>
    </div>
    {done?<div role="status">
      <p style={{color:'#83edc6'}}>Password changed. All existing sessions have been revoked.</p>
      <button autoFocus onClick={onClose}>Done</button>
    </div>:<form onSubmit={submit} aria-busy={busy} style={{display:'grid',gap:15,marginTop:16}}>
      <div style={{fontSize:13,color:'#bdcbee',lineHeight:1.5}}>
        {user.viewer_id?'This changes the shared viewer login and signs out both panels.':'This signs the member out on all devices.'}
        <br/>Use {min}–64 characters, up to 72 UTF-8 bytes.
      </div>
      {['newPassword','confirmPassword'].map(name=><label key={name} style={{display:'grid',gap:7}}>
        {name==='newPassword'?'New password':'Confirm password'}
        <input name={name} type={visible?'text':'password'} autoComplete="new-password" spellCheck={false}
          autoCapitalize="none" minLength={min} maxLength={64} required disabled={busy} autoFocus={name==='newPassword'}
          style={{width:'100%',padding:12,background:'#0b132c'}}/>
      </label>)}
      <label style={{display:'flex',alignItems:'center',gap:8,cursor:'pointer'}}>
        <input type="checkbox" checked={visible} disabled={busy} onChange={e=>setVisible(e.target.checked)}
          style={{width:16,height:16,accentColor:'#718aff'}}/> Show passwords
      </label>
      {error&&<div role="alert" style={{color:'#ffadb8'}}>{error}</div>}
      {busy&&<div role="status">Changing password…</div>}
      <div style={{display:'flex',justifyContent:'flex-end',gap:10,flexWrap:'wrap'}}>
        <button type="button" disabled={busy} onClick={onClose}>Cancel</button>
        <button type="submit" disabled={busy} style={{background:'linear-gradient(115deg,#385ddb,#7042ce)',fontWeight:600}}>Change password</button>
      </div>
    </form>}
  </dialog>;
}

function Members({owner,readOnly,can,records,report,focus}){
  const [page,setPage]=useState(1),[q,search]=useState(''),[status,filter]=useState(['active','blocked','pending','approved','rejected'].includes(focus)?focus:records&&!report?'pending':'all');
  const [selected,open]=useState(null),[notice,say]=useState(''),[busy,wait]=useState(false);
  const [passwordUser,setPasswordUser]=useState(null);
  const path=records?'/deposits?q=':'/users?search=';
  const state=useApi(path+encodeURIComponent(q)+'&page='+page+'&status='+status,records?15000:0);
  const detail=useApi(selected?'/operations/members/'+selected:null);
  const rows=state.data?.[records?'deposits':'users'];
  async function manageMember(user,action){
    if(!owner||busy)return;
    if(action==='delete'){
      if(user.viewer_id) return act('/operations/viewers/'+user.viewer_id,'DELETE',{});
      return act('/operations/members/'+user.id+'/account','DELETE',{reason:'Closed by admin from Users'});
    }
    const label=[user.public_id,user.nickname].filter(Boolean).join(' - ');
    const unit=user.viewer_id?'practice coins':'bonus credits';
    const amount=Number(prompt('Enter '+unit+' to '+action+' for '+label));
    if(!Number.isSafeInteger(amount)||amount<1||amount>1000000)return say('Enter 1 to 1,000,000 whole '+unit+'.');
    const reason=prompt('Reason for '+action+' - '+label)?.trim();
    if(!reason)return;
    await act('/operations/members/'+user.id+'/coins','POST',
      {amount,action,reason,key:crypto.randomUUID()},action+' '+amount+' '+unit+' for '+label+'?');
  }
  async function act(path,method,body,question){
    if(busy || (question && !window.confirm(question)))return;
    try{wait(true);say('');const result=await api(path,{method,body:JSON.stringify(body)});state.reload();if(method==='DELETE')open(null);say(records?result.message:'Saved.');}
    catch(e){say(e.message);}finally{wait(false);}
  }
  return <section className="surface">
    <form className="dash-tools" onSubmit={e=>{e.preventDefault();search(e.target.elements.term.value.trim());setPage(1);}}>
      <input name="term" placeholder={records?'UID, UTR or TxID':'UID, mobile or nickname'}/><button>Search</button>
      <select aria-label="Status" value={status} onChange={e=>{filter(e.target.value);setPage(1);}}>
        {(records?['all','pending','approved','rejected']:['all','active','blocked']).map(s=><option key={s}>{s}</option>)}
      </select>
      <button type="button" onClick={state.reload}>Refresh</button>
      {records&&<button type="button" disabled={!rows?.length} onClick={()=>download(rows,'records-'+page)}>Export page CSV</button>}
    </form>
    {!records&&owner&&!readOnly&&passwordUser&&<MemberPassword user={passwordUser} onClose={()=>setPasswordUser(null)}/>}
    {records&&<p>Approve confirms a manual receipt and credits the member’s wallet once. Gateway transactions retain their provider checks.</p>}
    {notice&&<p role="status">{notice}</p>}
    
{selected && (
  <>
    <Load state={detail} />
    {detail.data && (
      <UserProfile
        data={detail.data}
        onClose={() => open(null)}
      />
    )}
  </>
)}

    <Load state={state}/>
    {rows&&<><div className="dash-table"><table><thead><tr><th>Member</th>{records ? <th>Amount</th> : <><th>Mobile</th><th>Viewer ID</th></>}<th>Status</th><th>{records?'Reference':'Registered'}</th><th>Actions</th></tr></thead>
      <tbody>{rows.map(u=><tr key={u.id}><td>{u.public_id}<small>{u.nickname}</small>{!records&&<small>Wallet Balance &middot; {u.wallet_balance == null ? 'Unavailable' : money(u.wallet_balance)}</small>}</td>{records ? <td>{money(u.amount)}</td> : <>
          <td>{u.viewer_id ? <>&mdash;</> : u.mobile}</td>
          <td>{u.viewer_id ? <strong style={{color:'#63ddff',whiteSpace:'nowrap'}}>{u.mobile}</strong> : <>&mdash;</>}</td>
        </>}<td>{u.status}</td>
        <td style={{whiteSpace:"normal",overflowWrap:"anywhere",maxWidth:320}}>{u.usdt&&<><strong>{u.usdt} USDT · TRC20</strong><small>To {u.address}</small>{!readOnly&&can("records.review")&&<Receipt id={u.id}/>}<br/>TxID </>}{records?u.utr:date(u.created_at)}{records&&<><small>{date(u.created_at)}</small>{u.reviewed_at&&<small>Reviewed · {date(u.reviewed_at)}</small>}</>}</td>
        <td>{records?(!report&&u.status==='pending'&&can('records.review')?['approve','reject'].map(a=><button key={a} disabled={busy||readOnly}
          onClick={()=>act('/deposits/'+u.id,'PATCH',{action:a},a==='approve'?null:a+' '+money(u.amount)+' for '+u.public_id+'?')}>{a}</button>):'—'):
          <><button onClick={()=>open(u.id)}>Profile</button>
          {(owner||readOnly)&&['active','blocked'].includes(u.status)&&<>
            {['add','subtract','delete'].map((action,i)=><button key={action} disabled={busy||readOnly} className={i===2?'danger':''}
              onClick={()=>manageMember(u,action)}>{[u.viewer_id?'+ Add practice coins':'+ Add bonus',u.viewer_id?'Minus practice coins':'Minus bonus','Delete user'][i]}</button>)}
          </>}
          {can('users.manage')&&<>
            {['active','blocked'].includes(u.status)&&<button disabled={busy||readOnly} onClick={()=>{
              const block=u.status==='active',reason=block?prompt('Reason for suspension'):'';
              if(block&&!reason)return;
              act('/users/'+u.id+'/status','PATCH',{status:block?'blocked':'active',reason},'Change status for '+u.public_id+'?');
            }}>{u.status==='active'?'Suspend':'Restore'}</button>}
          </>}
          {(owner||readOnly||can('users.manage'))&&<button type="button" aria-haspopup="dialog"
            disabled={busy||readOnly||!owner||!['active','blocked'].includes(u.status)}
            onClick={()=>setPasswordUser(u)}>Change password</button>}</>}</td></tr>)}</tbody></table></div>
      {!rows.length&&<p>No matches</p>}<Pager page={page} set={setPage} total={state.data.total}/></>}
  </section>;
}

const verbs = {accept:'Accept', reject:'Reject'};

function WithdrawalReview({readOnly,row,refresh}){
  const [notice,say]=useState(''), [busy,wait]=useState(false);
  const actions=['pending','approved','processing'].includes(row.status) ? ['accept','reject'] : null;
  async function submit(event){
    event.preventDefault();
    const action=event.nativeEvent.submitter?.value;
    if(busy || !actions?.includes(action)) return;
    const form=new FormData(event.currentTarget);
    const body={action,remarks:form.get('remarks').trim()};
    const reference=form.get('reference').trim();
    if(action==='accept' && row.method==='usdt'){
      if(!/^[a-f0-9]{64}$/i.test(reference))return say('Enter the 64-character payout TxID after sending USDT.');
    }
    if(action==='accept' && reference) body.reference=reference;
    if(action==='reject' && !window.confirm('Reject request #'+row.id+' and refund any linked debit?'))return;
    wait(true);say('');
    try{
      const result=await api('/withdrawals/'+row.id,{method:'PATCH',body:JSON.stringify(body)});
      refresh(result.message);
    }catch(error){say(error.message);}
    finally{wait(false);}
  }
  return <div className="wd-review">
    <details>
      <summary>Payment details</summary>
      <p>{readOnly?'Sensitive details hidden':row.mobile || 'No mobile number'}</p>
      <p>{readOnly?row.method:row.method==='usdt'?<strong style={{overflowWrap:'anywhere'}}>{row.usdt_amount} USDT · TRC20<br/>{row.trc20_address}</strong>:row.method==='upi'?row.upi_id:[row.account_holder,row.account_number,row.ifsc_code].filter(Boolean).join(' · ')}</p>
      <p>Debit ID · {row.txn_id||'No debit'}</p>
    </details>
    <span>Payment reference · {row.payment_reference||'—'}</span>
    {actions?<form onSubmit={submit} onKeyDown={e=>{if(e.key==='Enter' && e.target.tagName==='INPUT')e.preventDefault();}}>
      <input disabled={readOnly} aria-label="Payment reference" name="reference" placeholder={row.method==="usdt"?"TRC20 payout TxID":"Payment reference (optional)"} maxLength={100} defaultValue={row.payment_reference||''}/>
      <input disabled={readOnly} name="remarks" aria-label="Admin remarks" placeholder="Remarks visible to member" maxLength={255} defaultValue={row.admin_note||''}/>
      <div>{actions.map(action=><button key={action} disabled={busy||readOnly} value={action} type="submit">{verbs[action]}</button>)}</div>
      {notice&&<p role="alert">{notice}</p>}
    </form>:<span>Remarks · {row.admin_note||'—'}</span>}
  </div>;
}

function Withdrawals({readOnly,manage}){
  const [notice,say]=useState('');
  const [page,setPage]=useState(1);
  const [q,search]=useState('');
  const [status,filter]=useState('all');
  const state=useApi('/withdrawals?'+new URLSearchParams({q,page,status,manage:manage?1:0}),15000);
  const rows=state.data?.withdrawals;
  return <section className="surface">
    <form className="dash-tools" onSubmit={e=>{
      e.preventDefault();
      search(e.currentTarget.elements.term.value.trim());
      setPage(1);
    }}>
      <input name="term" aria-label="Search withdrawals" placeholder="UID, request or transaction ID"/>
      <button type="submit">Search</button>
      <select aria-label="Withdrawal status" value={status} onChange={e=>{filter(e.target.value);setPage(1);}}>
        {['all','pending','processing','approved','rejected','completed'].map(s=><option key={s} value={s}>{s[0].toUpperCase()+s.slice(1)}</option>)}
      </select>
      <button type="button" onClick={state.reload}>Refresh</button>
    </form>
    <p>{manage?'Accept marks a manual withdrawal completed. It does not send money.':'Read only'} · Times in IST</p>
    {notice&&<p role="status">{notice}</p>}
    <Load state={state}/>
    {rows&&<>
      {rows.length?<div className="dash-table"><table>
        <thead><tr><th>Request</th><th>Member</th><th>Amount</th><th>Status</th><th>Requested</th><th>{manage?'Payment & review':'Debit ID'}</th></tr></thead>
        <tbody>{rows.map(r=><tr key={r.id}>
          <td>#{r.id}</td><td>{r.public_id||'Unavailable'}{!readOnly&&manage&&<small>{r.nickname} · ID {r.user_id}</small>}</td>
          <td>{money(r.amount)}<small>{r.method.toUpperCase()}</small></td>
          <td><span className={'wd-status '+r.status}>{r.status}</span></td>
          <td>{date(r.created_at)}{r.reviewed_at&&<small>Reviewed · {date(r.reviewed_at)}</small>}</td>
          <td>{manage?<WithdrawalReview readOnly={readOnly} key={r.status} row={r} refresh={message=>{say(message);state.reload();}}/>:r.txn_id||'No linked transaction'}</td>
        </tr>)}</tbody>
      </table></div>:<p>No matching withdrawal requests.</p>}
      <Pager page={page} set={setPage} total={state.data.total}/>
    </>}
  </section>;
}

export default function Users({admin,onLogout}){
  const profile=useApi('/profile');
  const me=useApi('/me',60000);
  const owner=me.data?.role==='super_admin';
  const readOnly=!!me.data?.readOnly;
  const can=p=>p==='owner'?owner:me.data?.permissions?.some(x=>x===p||x==='*');
  const visibleToUser=p=>readOnly||can(p);
  const [days,setDays]=useState(7),[tab,select]=useState(''),[q,set]=useState(''),[fold,toggle]=useState(false),[alerts,show]=useState(false);
  const overview=useApi(can('reports.view')?'/operations/overview?days='+days:null,60000);
  const menu=groups.flatMap(g=>g.slice(1)).filter(([,p])=>visibleToUser(p));
  const query=q.trim().toLowerCase();
  const matches=menu.filter(([name])=>name.toLowerCase().includes(query));
  const navigation=matches.length?matches:menu;
  const [page,,table]=profilePages.includes(tab)?[tab]:menu.find(([name])=>name===tab)||menu[0]||[];
  const input=useRef();
  useEffect(()=>{
    if(!readOnly)return;
    const root=document.querySelector('.dash-main');
    const annotate=()=>root.querySelectorAll(':disabled').forEach(el=>el.title='View-only access');
    const observer=new MutationObserver(annotate);
    observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled']});
    annotate();
    return ()=>observer.disconnect();
  },[readOnly]);
  const [mobile,setMobile]=useState(()=>innerWidth<851);
  useEffect(()=>{
    const media=matchMedia('(max-width:850px)');
    function change(){setMobile(media.matches);toggle(false);}
    function close(e){if(e.key==='Escape'&&media.matches)toggle(false);}
    media.addEventListener('change',change);
    window.addEventListener('keydown',close);
    return ()=>{media.removeEventListener('change',change);window.removeEventListener('keydown',close);};
  },[]);
  useEffect(()=>{const key=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='/'){e.preventDefault();input.current?.focus();}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[]);
  const [focus,setFocus]=useState('');
  function go(name,key=''){select(name);setFocus(key);set('');show(false);if(innerWidth<851)toggle(false);window.scrollTo(0,0);}
  async function openWebsite() {
  try {
    const result = await api('/website-auto-login', {
      method: 'POST'
    });

    if (!/^[a-f0-9]{64}$/i.test(result?.code || '')) {
      throw new Error('Invalid website login code.');
    }

    const settings = import.meta.env.DEV ? await api('/support/settings') : null;
    const configuredUrl = import.meta.env.PROD
      ? window.location.origin + '/'
      : settings?.website_url || settings?.settings?.website_url ||
        import.meta.env.VITE_KHELV_WEBSITE_URL || 'http://localhost:5173/';

    const url = new URL(configuredUrl);

    if (
      url.protocol !== 'https:' &&
      !(url.protocol === 'http:' &&
        ['localhost', '127.0.0.1'].includes(url.hostname))
    ) {
      throw new Error('Website must use HTTPS.');
    }

    url.hash = `sso=${result.code}`;

    // Open the website directly in the same tab.
    window.location.assign(url.toString());
  } catch (error) {
    window.alert(
      error.message || 'Website automatic login failed.'
    );
  }
}
  const counts=overview.data?.metrics;
  return <div className={'dashboard '+(fold?'fold':'')}>
    <aside id="admin-navigation"><strong><AdminBrand/></strong>
      {query&&!matches.length&&<div role="status"><small>No matches. Showing all modules.</small>
        <button type="button" onClick={()=>set('')}>Clear search</button></div>}
      {groups.map(([label,...items])=>{
        const visible=items.filter(item=>navigation.includes(item));
        return visible.length>0&&<div key={label}><small>{label}</small>{visible.map(([name])=>
          <button
  key={name}
  aria-current={page===name?'page':undefined}
  onClick={() => {
    if (name === 'Go to Website') {
      openWebsite();
    } else {
      go(name);
    }
  }}
>
  <NavIcon
    index={groups.flatMap(g=>g.slice(1)).findIndex(([n])=>n===name)}
  />
  {name}
  <span>›</span>
</button>)}</div>;
      })}
    </aside>
    {mobile&&fold&&<button aria-label="Close navigation" className="nav-shade" onClick={()=>toggle(false)}/>}
    <div className="dash-main">
      <header><button onClick={()=>toggle(!fold)} aria-label="Toggle sidebar" aria-expanded={mobile?fold:!fold} aria-controls="admin-navigation">☰</button>
        <input ref={input} type="search" name="module-search" autoComplete="off" aria-label="Search modules"
          placeholder="Search modules  Ctrl+/" value={q} onChange={e=>{
            if(document.activeElement!==e.currentTarget)return;
            set(e.currentTarget.value);toggle(innerWidth<851);
          }}
          onKeyDown={e=>{
            if(e.key==='Escape')set('');
            if(e.key==='Enter'&&query&&matches.length)go(matches[0][0]);
          }}/>
        {counts&&<button aria-label="Notifications" onClick={()=>show(!alerts)}>Alerts · {Number(counts.pending)+Number(counts.tickets)}</button>}
        <ProfileMenu profile={profile.data||admin} go={go} logout={onLogout}/>
      </header>
      {alerts&&counts&&<div className="surface">Pending payment records · {counts.pending}　 Open support tickets · {counts.tickets}</div>}
      <Load state={me}/>
      {me.data&&!page&&<p>No modules assigned to this role.</p>}
      {page&&<div key={page} className="dash-page" data-viewer={readOnly}>
        <div className="dash-heading"><h1>{page}</h1>{readOnly&&<small className="viewer-pill">Read only</small>}</div>
        {['Payment records','Transaction reports','Withdrawal Requests'].includes(page)&&can('withdrawals.view')&&can('records.view')&&
          <div className="dash-tools">
            <button aria-pressed={page!=='Withdrawal Requests'} onClick={()=>go('Transaction reports')}>Deposits</button>
            <button aria-pressed={page==='Withdrawal Requests'} onClick={()=>go('Withdrawal Requests')}>Withdrawals</button>
          </div>}
        {profilePages.includes(page)?<Profile state={profile} page={page} locked={!owner} logout={onLogout}/>:table?<Content table={table} readOnly={readOnly}/>:page==='Dashboard'?<Overview readOnly={readOnly} menu={menu} go={go} state={overview} days={days} setDays={setDays}/>:
          page==='Users'?<Members owner={owner} readOnly={readOnly} focus={focus} can={visibleToUser}/>:page==='Lottery demos'?<Lottery owner={owner} readOnly={readOnly}/>:
          page==='Android APK'?<Apk readOnly={readOnly}/>:page==='Site logo'?<HomeArt logo readOnly={readOnly}/>:page==='Splash screen'?<HomeArt splash readOnly={readOnly}/>:page==='Withdrawal Requests'?<Withdrawals readOnly={readOnly} manage={visibleToUser('withdrawals.manage')}/>:
          page==='Theme Control'?<ThemeControl readOnly={readOnly || !can('site.manage')}/>:
          page==='Verification settings'?<PaymentSettings readOnly={readOnly}/>:['Payment records','Transaction reports'].includes(page)?<Members readOnly={readOnly} focus={focus} can={visibleToUser} records report={page!=='Payment records'}/>:
          ['Customer Service','Users Feedback','Live Chat','Telegram','Go to Website'].includes(page)
            ?<Support page={page} readOnly={readOnly} websiteUrl={import.meta.env.VITE_KHELV_WEBSITE_URL||''} telegramUrl={import.meta.env.VITE_KHELV_TELEGRAM_URL||''}/>
            :['Administrators','Roles & permissions'].includes(page)
              ?<Access page={page} readOnly={readOnly} createViewer={focus==='viewer'}/>
              :<Settings page={page} readOnly={readOnly}/>}
      </div>}
      <DashboardCredit/>
    </div>
  </div>;
}
