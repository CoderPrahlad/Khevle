import {useState} from 'react';
﻿import useWallet from '../store/walletStore';
import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';
import useAuthStore from '../store/authStore';
import './Header.css';

const formatCompactInr = value =>
  Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

function ApkDownload(){
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  async function download(){
    if(busy)return;
    setBusy(true);
    setMessage('');
    try{
      const url='/api/games/android.apk';
      const response=await fetch(url,{method:'HEAD',cache:'no-store'});
      if(!response.ok||!response.headers.get('content-type')?.includes('application/vnd.android.package-archive')){
        setMessage('APK download is not available yet.');
        return;
      }
      const link=document.createElement('a');
      link.href=url;
      link.download='KHELV-CLUB.apk';
      link.click();
    }catch{setMessage('Download failed. Please try again.');}
    finally{setBusy(false);}
  }
  return <>
    <button className="kh-action" type="button" aria-label="Download APK" title="Download APK"
      disabled={busy} onClick={download} aria-busy={busy}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3v12m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/>
      </svg>
    </button>
    {message&&<div role="status" className="kh-download-note">{message}<button aria-label="Dismiss" onClick={()=>setMessage('')}>×</button></div>}
  </>;
}

export default function Header() {
  const { accessToken } = useAuthStore();
  const currency=useWallet(state=>state.data?.currency);
  const balance = useWallet(state => state.data?.balance);
  const error = useWallet(state => state.error);
  const amount = balance == null ? '—' : formatCompactInr(balance);

  return (
    <header className={accessToken ? "kh-header kh-member" : "kh-header"}>
      {accessToken ? (
        <>

          {/* Logo */}
          <Link to="/" className="kh-logo" aria-label="KHELV CLUB Home">
            <Logo />
          </Link>

          <div className="kh-amount-box">
            <span aria-hidden="true" className="kh-gold-coin">{currency==='INR'?'₹':'₹'}</span>
            <div className="kh-amount-content">
              {error ? <button type="button" title={error} onClick={useWallet.getState().reload}>Retry</button>
                : balance == null ? <i className="club-pending" role="status" aria-label="Loading wallet"/> : <span className="kh-amount-value--lg" title={amount} style={{'--digits':Math.max(9,amount.length)}}>{amount}</span>}
            </div>
            <Link
              to="/wallet"
              className="kh-plus"
              aria-label="Open wallet"
            >
              +
            </Link>
          </div>

          {/* Right side icons */}
          <div className="kh-header-actions">
            <ApkDownload/>

            <Link
              to="/account?view=Notifications"
              className="kh-action"
              aria-label="Notifications"
            >
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M3 3h18v14h-8l-6 5v-5H3z" />

                <circle cx="7" cy="10" r="1.2" fill="#fff" />
                <circle cx="12" cy="10" r="1.2" fill="#fff" />
                <circle cx="17" cy="10" r="1.2" fill="#fff" />
              </svg>
            </Link>
          </div>
        </>
      ) : (
        <div className="kh-guest-header">
          <Link to="/" className="kh-guest-logo">
            <Logo />
          </Link>

          <div className="kh-guest-actions">
            <Link to="/login" className="kh-login">
              Login
            </Link>

            <Link to="/register" className="kh-register">
              Register
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
