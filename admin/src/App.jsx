import { useEffect, useState, useRef } from 'react';
import { api } from './api.js';
import Users from './Users.jsx';
import AdminBrand from './AdminBrand';
import './Login.css';

const Icon = ({ name }) => name === 'user' ? <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.5 3-7 8-7s8 2.5 8 7"/></svg> : name === 'lock' ? <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>;

function playLoginReminder() {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
  try {
    const message = new SpeechSynthesisUtterance("\u092a\u0939\u0932\u0947 \u0915\u094b\u0921\u0930 \u092a\u094d\u0930\u0939\u094d\u0932\u093e\u0926 \u092f\u0942\u091f\u094d\u092f\u0942\u092c \u091a\u0948\u0928\u0932 \u0915\u094b \u0938\u092c\u094d\u0938\u0915\u094d\u0930\u093e\u0907\u092c \u0915\u0930\u094b\u0964");
    message.lang = 'hi-IN';
    window.speechSynthesis.speak(message);
  } catch {
    // Voice support is optional and must not interrupt sign-in.
  }
}

function SubscribePrompt({dismiss}) {
  const dialog = useRef(null);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog ref={dialog} className="subscribe-prompt" aria-labelledby="subscribe-heading" onCancel={dismiss}>
    <svg aria-hidden="true" width="56" height="40" viewBox="0 0 56 40">
      <rect width="56" height="40" rx="12" fill="#ff2945"/>
      <path d="M23 11v18l15-9z" fill="white"/>
    </svg>
    <h2 id="subscribe-heading">Subscribe to Coder Prahlad</h2>
    <p>Follow Coder Prahlad on YouTube for new videos and updates.</p>
    <div>
      <button type="button" onClick={dismiss}>Cancel</button>
      <a href="https://www.youtube.com/@coderprahlad0" target="_blank" rel="noopener noreferrer" onClick={dismiss}>Subscribe</a>
    </div>
  </dialog>;
}

export default function App() {
  const [showSubscribe, setShowSubscribe] = useState(false);
  const [admin, setAdmin] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [visible, reveal] = useState(false);
  const [pending, setPending] = useState(false);
  const [remember, rememberMe] = useState(() => localStorage.getItem('club-remember') === 'yes');
  const [checking, setChecking] = useState(() => localStorage.getItem('club-remember') === 'yes' || !!sessionStorage.getItem('khelv-admin'));

  useEffect(() => {
    if (localStorage.getItem('club-remember') === 'yes' || sessionStorage.getItem('khelv-admin')) {
      api('/me').then(setAdmin).catch(err => {
        if (err.status === 401) sessionStorage.removeItem('khelv-admin');
        setError(err.status === 401 ? 'Your session expired. Sign in again.' : 'Unable to check your session. Refresh to retry.');
      }).finally(() => setChecking(false));
    }
  }, []);

  useEffect(() => {
    function expired() { setAdmin(null); setError('Your session expired. Sign in again.'); }
    window.addEventListener('club:expired', expired);
    return () => window.removeEventListener('club:expired', expired);
  }, []);

  async function login(e) {
    e.preventDefault();
    if (pending) return;
    if (!email.trim() || !password) return setError('Enter your email or viewer ID and password.');
    setError(''); setPending(true);
    try {
      const data = await api('/login', { method: 'POST', body: JSON.stringify({ email: email.trim(), password, remember }) });
      sessionStorage.removeItem('khelv-admin');
      if (data.token) sessionStorage.setItem('khelv-admin', data.token);
      localStorage.setItem('club-remember', remember ? 'yes' : 'no');
      setAdmin(data.admin); setPassword(''); reveal(false);
      const remind = data.admin.role !== 'super_admin';
      setShowSubscribe(remind);
      if (remind) playLoginReminder();
    } catch (err) {
      setError(err.status === 401 ? 'Login ID or password is incorrect.'
        : err.status === 429 ? 'Too many attempts. Try again in a minute.'
        : err.status === 503 ? 'Service temporarily unavailable. Please try again later.'
        : 'Unable to sign in. Check your connection and try again.');
    } finally { setPending(false); }
  }

  async function logout() {
    try { await api('/logout', { method: 'POST' }); } catch { /* Clear local session even when offline. */ }
    sessionStorage.removeItem('khelv-admin'); localStorage.removeItem('club-remember'); setAdmin(null);
  }

  function dismissSubscribe() {
    setShowSubscribe(false);
    window.speechSynthesis?.cancel();
  }

  if (admin) return <>
    <Users admin={admin} onLogout={logout} />
    {showSubscribe && <SubscribePrompt dismiss={dismissSubscribe} />}
  </>;

  return <main className="admin-signin">
    <div className="login-orb login-orb-one" aria-hidden="true" />
    <div className="login-orb login-orb-two" aria-hidden="true" />
    <div className="login-layout">
      <section className="login-intro" aria-label="Admin portal information">
        <div className="login-intro-tag"><span className="login-status-dot" /> PRIVATE MANAGEMENT PORTAL</div>
        <h2>Everything in<br /><span>your control.</span></h2>
        <p>One secure workspace to manage your club, monitor activity and stay in control.</p>
        <div className="login-intro-rule" />
        <div className="login-intro-note"><span className="login-note-icon">✦</span><span>Built for your team.<br /><strong>Access based on your role.</strong></span></div>
      </section>
      <section className="admin-login-card" aria-label="Admin sign in">
        <div className="admin-brand"><AdminBrand /></div>
        <div className="login-card-kicker">WELCOME BACK</div>
        <h1>Sign in to your account</h1>
        <p className="login-caption">Enter your credentials to continue</p>
        {checking ? <div className="login-checking" role="status"><span className="login-spinner" /> Checking your session…</div> :
          <form onSubmit={login} aria-busy={pending}>
            <label htmlFor="staff-email">Email or Viewer ID</label>
            <div className="staff-field"><Icon name="user" />
              <input id="staff-email" name="email" type="text" placeholder="Enter email or viewer ID" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} maxLength={190} required />
            </div>
            <label htmlFor="staff-pass">Password</label>
            <div className="staff-field"><Icon name="lock" />
              <input id="staff-pass" name="password" type={visible ? 'text' : 'password'} placeholder="Enter your password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required />
              <button className="password-toggle" type="button" aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} onClick={() => reveal(!visible)}><Icon name="eye" />{visible && <span className="eye-slash" />}</button>
            </div>
            <label className="remember"><input type="checkbox" checked={remember} onChange={e => rememberMe(e.target.checked)} /> <span>Remember me for 7 days</span></label>
            {error && <p className="login-error" role="alert">{error}</p>}
            <button className="login-submit" type="submit" disabled={pending}>{pending ? <><span className="login-spinner" /> Signing in…</> : <>Sign in <span aria-hidden="true">→</span></>}</button>
          </form>}
        <div className="login-card-footer"><span className="login-status-dot" /> Secure admin access <span className="login-footer-sep">·</span> KHELV CLUB</div>
      </section>
    </div>
    <div className="login-bottom">© {new Date().getFullYear()} KHELV CLUB · Authorized personnel only</div>
  </main>;
}
