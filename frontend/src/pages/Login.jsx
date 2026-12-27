import SlidePuzzle from '../components/SlidePuzzle';
import {LanguageButton,useLanguage} from '../Language';

import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Logo from '../components/Logo';
import { login, getMe } from '../api/auth';
import useAuthStore from '../store/authStore';
import './AuthPages.css';

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="5" y="1.5" width="14" height="21" rx="2.5" />
      <rect x="10" y="18.5" width="4" height="1.5" rx=".75" fill="#20235e" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
      <rect x="3" y="10" width="18" height="12" rx="2.5" fill="currentColor" />
      <path d="M7 10V7a5 5 0 0 1 10 0v3" />
      <circle cx="12" cy="16" r="1.5" fill="#20235e" stroke="none" />
    </svg>
  );
}

function EyeIcon({ hidden }) {
  return (
    <svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {hidden && <path d="M3 21 21 3" strokeWidth="2.2" />}
    </svg>
  );
}

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M2 5h20v14H2V5Zm1.5 1.5L12 13l8.5-6.5H3.5Z" />
    </svg>
  );
}

export default function Login() {
  const {t}=useLanguage();
  const destination=useLocation().state;
  const walletAction = ['deposit','withdraw'].includes(destination?.walletAction) ? destination.walletAction : null;
  const navigate = useNavigate();
  const setAuth = useAuthStore(s => s.setAuth);

  const [viewer, setViewer] = useState(false);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [puzzle, showPuzzle] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setError('');

    if (viewer && !/^[a-z][a-z0-9_-]{3,14}$/i.test(phone)) {
      setError('Enter the viewer ID created by your administrator.');
      return;
    }
    if (!viewer && !/^[6-9]\d{9}$/.test(phone)) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }

    if (!password) {
      setError('Please enter your password.');
      return;
    }

    showPuzzle(true);
  }

  async function submitVerified(proof) {
    setLoading(true);

    try {
      const { data } = await login(phone, password, proof);

      setAuth(null, data.accessToken, data.refreshToken);

      const me = await getMe();

      setAuth(me.data, data.accessToken, data.refreshToken);

      if (walletAction && me.data?.demo) {
        showPuzzle(false);
        setError('Sign in with your INR wallet account to continue.');
      }
      else if(walletAction) navigate(walletAction==='withdraw'?'/account?view=Withdraw':'/wallet',{replace:true});
      else if(destination?.support) navigate('/account?view=Support',{replace:true});
      else if(destination?.walletDeposit) navigate('/wallet?amount=1000',{replace:true});
      else if(destination?.launchGame && /^[-a-z0-9_]+$/i.test(destination.launchGame))
        navigate('/game/'+destination.launchGame,{replace:true});
      else navigate('/', { replace: true, state:{welcome:true} });
    } catch (err) {
      if (err.response?.data?.code === 'PUZZLE') return err.response.data.error;
      showPuzzle(false);
      setError(
        err.response?.data?.error ||
        'Invalid phone number or password.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-screen khelv-login">
      {puzzle && <SlidePuzzle action="login" busy={loading} submit={submitVerified} cancel={()=>showPuzzle(false)}/>}

      {/* HEADER */}
      <header className="auth-top">
        <Link to="/" className="auth-back" aria-label="Back">
          ‹
        </Link>

        <div className="auth-brand">
          <Logo/>
        </div>

        <LanguageButton/>
      </header>

      {/* GRADIENT BANNER */}
      <section className="auth-intro">
        <h1>{t('Log in')}</h1>
        <p>
          {walletAction ? (walletAction==='withdraw' ? 'Sign in with your phone to withdraw.' : 'Sign in with your phone to deposit.') : t('Use your phone number or Viewer ID.')}<br/>{t('Contact support if you forget your password.')}
        </p>
      </section>

      <main className="auth-body">

        {/* LOGIN TABS */}
        <div className="auth-tabs">
          {(walletAction ? [false] : [false,true]).map(id => (
            <button key={String(id)} type="button" aria-pressed={viewer === id}
              className={'auth-tab' + (viewer === id ? ' active' : '')}
              onClick={() => { if (id !== viewer) { setViewer(id); setPhone(''); setError(''); } }}>
              {id ? <MailIcon/> : <PhoneIcon/>}
              <strong>{t(id ? 'Viewer ID' : 'Phone number')}</strong>
            </button>
          ))}
        </div>

        {error && (
          <div className="auth-error" role="alert">
            {t(error)}
          </div>
        )}

        <form onSubmit={handleLogin}>

          {/* PHONE */}
          <div className="auth-field">
            <label htmlFor="login-phone">
              <PhoneIcon /> {t(viewer ? 'Viewer ID' : 'Phone number')}
            </label>

            <div className={viewer ? '' : 'auth-phone'}>
              {!viewer && <div className="auth-prefix">+91</div>}
              <input
                id="login-phone"
                className="auth-input"
                type={viewer ? 'text' : 'tel'}
                inputMode={viewer ? 'text' : 'numeric'}
                autoComplete="username"
                autoCapitalize="none"
                placeholder={t(viewer?'Viewer ID':'Phone number')}
                maxLength={viewer ? 15 : 10}
                value={phone}
                onChange={e => setPhone(viewer ? e.target.value.trim() : e.target.value.replace(/\D/g, ''))}
                required
              />
            </div>
          </div>

          {/* PASSWORD */}
          <div className="auth-field">
            <label htmlFor="login-password">
              <LockIcon /> {t('Password')}
            </label>

            <div className="auth-password">
              <input
                id="login-password"
                className="auth-input"
                type={showPassword ? 'text' : 'password'}
                placeholder={t('Password')}
                autoComplete="current-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />

              <button
                type="button"
                className="auth-eye"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                <EyeIcon hidden={!showPassword} />
              </button>
            </div>
          </div>

          {/* REMEMBER / FORGOT */}
          <div className="auth-actions">
            <label className="auth-check">
              <input
                type="checkbox"
                checked={remember}
                onChange={e => setRemember(e.target.checked)}
              />
              <span>{t('Remember password')}</span>
            </label>

            <Link to="/forgot-password">
              {t('Forgot password?')}
            </Link>
          </div>

          {/* LOGIN BUTTON */}
          <button
            className="auth-primary"
            type="submit"
            disabled={loading}
          >
            {loading ? <span role="status"><i className="club-pending" aria-hidden="true"/> Loading&hellip;</span> : t('Log in')}
          </button>

          {/* REGISTER BUTTON */}
          <Link to="/register" className="auth-secondary">
            {t('Register')}
          </Link>

        </form>
      </main>
    </div>
  );
}
