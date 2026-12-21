import {useEffect, useRef, useState} from 'react';
import client from '../api/client';
import {Loading, errorText, useRemote} from '../components/Member';
import {inputIST} from '../../../shared/ist.mjs';

export default function AccountNotifications({inbox}) {
  const [info, setInfo] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [error, setError] = useState('');
  const alerts = useRemote(info ? '/games/announcements' : null);
  const personal = inbox.data?.notifications || [];
  const broadcasts = inbox.data?.information || [];
  const items = info ? [
    ...broadcasts.map(n => ({...n, id:'notice-'+n.id})),
    ...(alerts.data?.announcements || []).map(a => ({...a, id:'news-'+a.id, body:a.content}))
  ] : personal;
  const latest = personal.find(n => !n.read_at)?.id;
  const marked = useRef(null);
  useEffect(() => {
    if (info || !latest || latest === marked.current) return;
    marked.current = latest;
    client.post('/notifications/read', {}, {timeout:10000})
      .then(() => inbox.reload())
      .catch(err => {marked.current = null; setError(errorText(err));});
  }, [info, latest]);

  async function remove(id) {
    if (removing || !window.confirm('Delete this notification?')) return;
    setRemoving(id);
    setError('');
    try {
      await client.delete('/notifications/' + id, {timeout:10000});
      await inbox.reload();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setRemoving(null);
    }
  }

  return <div className="ac-inbox">
    <div className="ac-inbox-tabs" role="group" aria-label="Message type">
      <button aria-pressed={!info} onClick={() => setInfo(false)}>Notification</button>
      <button aria-pressed={info} onClick={() => setInfo(true)}>Information</button>
    </div>
    <Loading state={inbox}/>
    {info && <Loading state={alerts}/>}
    {error && <p role="alert">{error}</p>}
    {items.map(n => <article key={n.id}>
      <header>
        <svg viewBox="0 0 20 18" aria-hidden="true">
          <rect x="1" y="1" width="18" height="16" rx="4" fill="#767bb0"/>
          <path d="M5 6Q10 13 15 6" fill="none" stroke="white" strokeWidth="1.4"/>
        </svg>
        <strong>{n.title}</strong>
        {!info && <button type="button" aria-label={'Delete '+n.title} disabled={removing !== null} onClick={() => remove(n.id)}>
          <svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" strokeWidth="1.55" fill="none" strokeLinecap="round">
            <path d="M2 6H22 M9 6V3H15V6 M5 6V22H19V6 M10 10V18 M14 10V18"/>
          </svg>
        </button>}
      </header>
      {n.created_at && <time>{inputIST(n.created_at).replace('T', ' ')}</time>}
      <p>{n.body}</p>
    </article>)}
    {!items.length && inbox.data && (!info || alerts.data) && <p>{info ? 'No information yet.' : 'No notifications yet.'}</p>}
  </div>;
}
