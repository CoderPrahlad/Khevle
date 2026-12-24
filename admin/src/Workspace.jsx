
import {useEffect,useRef,useState} from 'react';
import {api} from './api';
import {encodeUpload} from './Settings';
import {Load,useApi} from './Users';
import {when,dateIST,timeIST} from '../../shared/ist.mjs';

const paths=[
 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 'M5 21v-3a7 5 0 0 1 14 0v3M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
 'M12 4a8 8 0 1 0 8 8M12 7v5l4 2M17 4h4v4',
 'M5 6h14l3 13h-4l-3-4H9l-3 4H2zM6 10h4M8 8v4M15 10h2',
 'M3 4h7v6H3zM14 4h7v6h-7zM3 14h18v6H3z',
 'M3 8l9-5 9 5-9 5zM3 13l9 5 9-5M3 17l9 5 9-5',
 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 3l-4 18',
 'M3 3h18v18H3zM7 7h1M12 12h1M16 17h1',
 'M2 12h5l4-9 3 17 3-8h5',
 'M3 4h18v16H4zM3 17l6-6 4 4 3-3 5 5M15 8h1',
 'M6 2h12v20H6zM11 19h2',
 'M2 5h20v14H2zM8 9l-3 3 3 3M16 9l3 3-3 3',
 'M12 3v12M7 10l5 5 5-5M3 16v5h18v-5',
 'M2 5h20v14H2zM2 10h20M6 15h4',
 'M12 16V3M6 9l6-6 6 6M4 15v6h16v-6',
 'M4 21V11M11 21V4M18 21V8',
 'M12 2l9 4v6q-1 7-9 10-8-3-9-10V6zM8 12l3 3 5-6',
 'M4 4h16v16H4zM8 16q4-6 8 0M10 9a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
 'M13 9a5 5 0 1 0 2 4l7 0V9zM7 10h1',

 // Support icons
 'M4 13v-2a8 8 0 0 1 16 0v2M4 13H3v5a2 2 0 0 0 2 2h2v-7H4zM20 13h1v5a2 2 0 0 1-2 2h-2v-7h3z',
 'M4 4h16v13H8l-4 4V4zM8 8h8M8 12h6',
 'M4 5h16v12H8l-4 4V5zM8 9h8M8 13h5',
 'M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z',
 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2c-3 3-4 6-4 10s1 7 4 10M12 2c3 3 4 6 4 10s-1 7-4 10'
];

export function NavIcon({index}){
  return <svg width="17" height="17" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={paths[index]||paths[0]}/></svg>;
}

const activityLabels={
  'apk.publish':'Published Android APK','admin.login':'Signed in','admin.login_failed':'Sign-in failed','admin.logout':'Signed out',
  'page.save':'Published page changes','image.upload':'Uploaded artwork','permissions.update':'Updated permissions',
  'viewer.create':'Created viewer ID','viewer.update':'Changed viewer access','viewer.delete':'Deleted viewer ID',
  'profile.update':'Updated profile','password.change':'Changed password','session.revoke':'Revoked session',
  'test.result.save':'Scheduled test result','test.result.update':'Updated test result','test.result.cancel':'Cancelled test result'
};

export function Recent({rows}){
  return <section className="surface recent"><h3>Recent activity <small>IST</small></h3>
    {!rows.length&&<p>No activity in this period.</p>}
    {rows.map(r=><article key={r.type+r.id}>
      <b><NavIcon index={{Admin:17,Login:2,Registration:1,Withdrawal:14,Deposit:13}[r.type]}/>{r.type}</b>
      <div><strong>{r.actor||'Unknown member'}</strong><small>{activityLabels[r.action]||r.action.replace(/[._]/g,' ')} · #{r.id}</small></div>
      <time>{dateIST(r.created_at)}<small>{timeIST(r.created_at)}</small></time>
      <span className={'wd-status '+r.status.toLowerCase()}>{r.status}</span>
    </article>)}
  </section>;
}

export const profilePages=['My Profile','Account Settings','Change Password'];

export function ProfileMenu({profile,go,logout}){
  const menu=useRef();
  return <details ref={menu} className="profile-menu" onBlur={e=>{
    if(!e.currentTarget.contains(e.relatedTarget))menu.current.open=false;
  }} onKeyDown={e=>{if(e.key==='Escape')menu.current.open=false;}}>
    <summary aria-label="Profile">{profile.photo?<img src={profile.photo} alt=""/>:<NavIcon index={1}/>}</summary>
    <div><strong>{profile.name}</strong>{profilePages.map(page=><button key={page} onClick={()=>{menu.current.open=false;go(page);}}>{page}</button>)}
      <button onClick={logout}>Logout</button></div>
  </details>;
}

export function Profile({state,page,locked,logout}){
  const [message,say]=useState(''),[busy,wait]=useState(false);
  const data=state.data;
  useEffect(()=>{state.reload();},[page]);
  if(!data)return <Load state={state}/>;
  const password=page===profilePages[2];

  async function save(e){
    e.preventDefault();
    if(locked||busy)return;
    const body=Object.fromEntries(new FormData(e.currentTarget));
    try{
      wait(true);say('');
      if(body.photo?.size)body.image=await encodeUpload(body.photo);
      delete body.photo;
      if(password&&body.password!==body.confirm)throw Error('Passwords must match.');
      const code=e.target.elements.changeCode;
      if(code)code.value='';
      await api(password?'/profile/password':'/profile',{method:'PUT',body:JSON.stringify(body)});
      if(password)return logout();
      say('Profile saved.');state.reload();
    }catch(err){say(err.message);}finally{wait(false);}
  }

  return <section className="surface account-card">
    <h3>{data.name}</h3><p>Last login · {when(data.last_login_at)} IST</p>
    {page===profilePages[1]?<>
      <h3>Active sessions</h3>
      {data.sessions.map(s=><article key={s.id}><div>{s.device}<small>{when(s.started_at)} IST · Expires {when(s.expires_at)} IST</small></div>
        {s.current?'This session':<button disabled={locked} onClick={async()=>{
          try{await api('/profile/sessions/'+s.id,{method:'DELETE'});state.reload();}
          catch(e){say(e.message);}
        }}>Revoke</button>}</article>)}
    </>:<form onSubmit={save}><fieldset className="write-controls" disabled={locked||busy}>
      {password?<>
        <label>Current password<input type="password" autoComplete="current-password" required name="current"/></label>
        <label>New password<input type="password" autoComplete="new-password" required minLength="12" maxLength="64" name="password"/></label>
        <label>Confirm password<input type="password" autoComplete="new-password" required name="confirm"/></label>
        <p>Use 12–64 characters. Changing your password signs out every session.</p>
      </>:<>
        {data.photo&&<img width="72" src={data.photo} alt="Profile"/>}
        <label>Profile photo<input type="file" accept="image/png,image/jpeg,image/webp" name="photo"/></label>
        <label>Name<input required name="name" defaultValue={data.name}/></label>
        <label>Email or viewer ID<input required type={locked?'text':'email'} name="email" defaultValue={data.email}/></label>
        <label>Mobile number<input type="tel" name="mobile" defaultValue={data.mobile||''}/></label>
      </>}
      {!locked&&<label>Admin change code{!password&&' (required to change email)'}
        <input type="password" inputMode="numeric" autoComplete="off" name="changeCode"
          pattern="[0-9]{4}" maxLength={4} required={password} placeholder="4-digit code"/>
      </label>}
      <button type="submit">{busy?'Saving…':password?'Change password':'Save profile'}</button>
    </fieldset></form>}
    <p role="status">{message}</p>
  </section>;
}

export function TestRounds({game,readOnly}){
  const path='/test-rounds?game='+game;
  const state=useApi(path);
  const [now,tick]=useState(0),[busy,wait]=useState(false),[message,say]=useState('');
  const data=state.data;

  useEffect(()=>{
    if(!data)return;
    const offset=data.now-Date.now();
    const clock=setInterval(()=>tick(Date.now()+offset),500);
    const refresh=setTimeout(state.reload,Math.max(500,data.rounds[0].closes-data.now+1200));
    return ()=>{clearInterval(clock);clearTimeout(refresh);};
  },[data]);

  if(state.error)return <section className="surface"><h3>Test rounds</h3><p>Unavailable. Requires demo-only mode.</p><button onClick={state.reload}>Retry</button></section>;
  if(!data)return <Load state={state}/>;

  const hint={k3:'Three dice, 1–6','5d':'Five digits, 0–9',moto:'Three different bikes, 1–10'}[game]||'One digit, 0–9';

  async function save(closes,result){
    if(readOnly||busy)return;
    wait(true);say('');
    try{
      await api(path,{method:'PUT',body:JSON.stringify({closes,result})});
      say(result?'Test result saved.':'Automatic draw restored.');state.reload();
    }catch(err){say(err.message);}finally{wait(false);}
  }

  return <section className="surface sandbox"><h3>{data.name} · Test rounds only</h3>
    <p>Separate 30-second draws. No players or wallet effects. {hint}. Separate values with commas.</p>
    {data.rounds.map(({closes,preset},i)=><form key={closes+'-'+preset} onSubmit={e=>{
      e.preventDefault();
      const value=e.currentTarget.elements.result.value.trim();
      if(!/^\d+(\s*,\s*\d+)*$/.test(value))return say(hint);
      save(closes,value.split(',').map(Number));
    }}><strong>{i?'Upcoming':'Current'} · {Math.max(0,Math.ceil((closes-(now||data.now))/1000))}s<small>TEST-{game}-{closes}</small></strong>
      <fieldset className="write-controls" disabled={readOnly||busy||now>=closes}>
        <input name="result" aria-label="Test result" required defaultValue={preset||''} placeholder="Automatic"/>
        <button type="submit">{preset?'Update':'Save'}</button>
        <button type="button" disabled={!preset} onClick={()=>save(closes,null)}>Cancel</button>
      </fieldset></form>)}
    {data.previous?.result&&<p>TEST-{game}-{data.previous.closes} · {data.previous.overridden?'Overridden':'Automatic'} · {data.previous.result}</p>}
    <p role="status">{message}</p>
  </section>;
}
