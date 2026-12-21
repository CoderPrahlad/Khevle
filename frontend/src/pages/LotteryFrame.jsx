import Logo from '../components/Logo';
﻿import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './LotteryFrame.css';

export const duration = seconds =>
  seconds < 60 ? seconds + 'sec' : seconds / 60 + ' Min';

const pad = value => String(value).padStart(2, '0');

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

export function Countdown({ left }) {
  const countdown =
    pad(Math.floor(left / 60)) + ':' + pad(left % 60);

  return (
    <div
      className="wg-count"
      role="timer"
      aria-label={countdown}
    >
      {[...countdown].map((digit, i) => (
        <span key={i}>{digit}</span>
      ))}
    </div>
  );
}

export function NumberBall({
  number,
  color,
  accent = color
}) {
  return (
    <span
      className="wg-ball"
      style={{
        '--top': color,
        '--base': accent
      }}
    >
      <b>{number}</b>
    </span>
  );
}

function Clock({ seconds }) {
  return (
    <svg
      width="42"
      height="42"
      viewBox="0 0 44 44"
      aria-hidden="true"
    >
      <circle
        cx="22"
        cy="22"
        r="20"
        fill="currentColor"
        stroke="#edf3ff"
        strokeWidth="3"
      />

      <circle
        cx="22"
        cy="22"
        r="16"
        fill="none"
        stroke="#fff9"
        strokeWidth="3"
        strokeDasharray="1.4 7"
      />

      <path
        d="M22 22V10"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
        transform={`rotate(${seconds / 60 * 360} 22 22)`}
      />

      <path
        d="M15 16L22 22L30 14"
        fill="none"
        stroke="#292448"
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      <circle
        cx="22"
        cy="22"
        r="2.4"
        fill="white"
      />
    </svg>
  );
}

// Format existing INR ledger balance.
// This is not the approved-deposit total or a betting balance.
const formatBalance = value => {
  if (
    value === null ||
    value === undefined ||
    value === ''
  ) {
    return '₹—';
  }

  const amount = Number(value);

  if (
    !Number.isFinite(amount) ||
    amount < 0
  ) {
    return '₹—';
  }

  return inr.format(amount);
};

export default function LotteryFrame({
  data,
  left,
  sound,
  busy,
  rules,
  refresh,
  changeTimer,
  walletBalance,
  practicePoints,
  currency,
  onDeposit,
  onWithdraw,
  children
}) {
  const navigate = useNavigate();
  const [panel, setPanel] = useState('');
  const dialog = useRef(null);

  const { name, seconds, timers } = data;
  const inrWallet=currency==='INR' && Number.isFinite(walletBalance);
  const needsLogin=currency==='DEMO' || data.practice;
  function openWallet(action) {
    if (!inrWallet) {
      if (needsLogin) navigate('/login', {state:{walletAction:action}});
      return;
    }
    if (action === 'withdraw') {
      if (onWithdraw) onWithdraw();
      else navigate('/account?view=Withdraw');
    } else if (onDeposit) onDeposit();
    else navigate('/wallet');
  }
  const isK3 = name === 'K3';

  const durations = isK3
    ? [
        ...timers.filter(s => s >= 60),
        ...timers.filter(s => s < 60)
      ]
    : timers;

  function open(panelName) {
    setPanel(panelName);

    if (dialog.current && !dialog.current.open) {
      dialog.current.showModal();
    }
  }

  return (
    <div className={isK3 ? 'wg k3' : 'wg'}>
      <header>
        <Link to="/" aria-label="Back to Home">
          ‹
        </Link>

        <h1 className="sr-only">{name}</h1>
        <Link to="/" className="round-brand" aria-label="KHELV CLUB home"><Logo/></Link>

        {sound}

        <button
          type="button"
          onClick={() => open('How to play')}
          aria-label="Game rules"
        >
          ?
        </button>

        <a
          href="#wg-history"
          aria-label="Round history"
        >
          ↶
        </a>
      </header>

      <section className="wg-wallet">
        <strong>
          {inrWallet ? formatBalance(walletBalance) : needsLogin ? 'INR wallet' : '—'}

          <button
            type="button"
            onClick={refresh}
            disabled={busy}
            aria-label="Refresh round and balance"
            title="Refresh balance"
          >
            ⟳
          </button>
        </strong>

        <p>
          {inrWallet ? 'Wallet balance' : needsLogin ? 'Sign in with your phone to deposit or withdraw' : 'Wallet balance unavailable'}
        </p>

        {(inrWallet || needsLogin) && <div>
          <button
            type="button"
            className="wg-withdraw-btn"
            onClick={() => openWallet('withdraw')}
          >
            Withdraw
          </button>

          <button
            type="button"
            className="wg-deposit-btn"
            onClick={() => openWallet('deposit')}
          >
            Deposit
          </button>
        </div>}
      </section>

      {currency==='DEMO' && Number.isFinite(walletBalance) && <p className="wg-free">Viewer coins · {walletBalance.toLocaleString('en-IN')} · No cash value</p>}
      {data.practice&&<p className="wg-free">Practice points · {practicePoints.toLocaleString("en-IN")} · Wallet unchanged</p>}
      <aside>
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            d="M2 9H6L12 4V20L6 15H2Z"
            fill="#679aff"
          />

          <path
            d="M15 8Q19 12 15 16M18 5Q25 12 18 19"
            fill="none"
            stroke="#679aff"
            strokeWidth="2"
          />
        </svg>

        <p>{data.message}</p>

        <button
          type="button"
          onClick={() => open('Announcement')}
        >
          Detail
        </button>
      </aside>

      <nav aria-label={name + ' round duration'}>
        {durations.map(s => (
          <button
            key={s}
            type="button"
            disabled={busy}
            aria-pressed={s === seconds}
            onClick={() => {
              if (s !== seconds) {
                changeTimer(s);
              }
            }}
          >
            <Clock
              seconds={s === seconds ? left : 0}
            />

            {isK3 ? (
              <span className="wg-duration-label">
                K3 {s < 60 ? s : s / 60}
                <br />
                {s < 60 ? 'Sec' : 'Min'}
              </span>
            ) : (
              <>
                {name}
                <br />
                <span className="wg-duration-label">{duration(s)}</span>
              </>
            )}
          </button>
        ))}
      </nav>

      {children(() => open('How to play'))}

      <dialog
        ref={dialog}
        onClose={() => setPanel('')}
      >
        <button
          type="button"
          className="float-right px-3 text-xl"
          onClick={() => dialog.current?.close()}
          aria-label="Close"
        >
          ×
        </button>

        <h2 className="mb-3 text-lg font-bold">
          {panel}
        </h2>

        {panel === 'Announcement' && data.message}

        {panel === 'How to play' && (
          <p>{rules}</p>
        )}
      </dialog>
    </div>
  );
}
