const navy = '#1d245e';
const shade = '#3654a0';

function HistorySheet({ transaction }) {
  return <>
    <rect x="2" y="1" width="25" height="30" rx="5" />
    <path d="M9 8h11M9 14h10M9 20h5" stroke={navy} strokeWidth="3" />
    <circle cx="25" cy="24" r="7" stroke="currentColor" fill={navy} />
    <path fill="none" stroke="currentColor" strokeWidth="1.4"
      d={transaction ? 'M21 22h8l-2-2M29 26h-8l2 2' : 'M27 21h-3a1.5 1.5 0 0 0 0 3h2a1.5 1.5 0 0 1 0 3h-3M25 19.5v9'} />
  </>;
}

const artwork = {
  wallet: <>
    <rect x="3" y="3" width="19" height="16" rx="6" fill="#ff5c62" />
    <rect x="3" y="8" width="25" height="21" rx="6" fill="#7d384d" />
    <path d="M9 14h8" stroke="#ff666a" strokeWidth="2.5" />
    <rect x="23" y="15" width="8" height="6" rx="2" fill="#ff666a" />
  </>,
  deposit: <>
    <path d="M3 16a13 10 0 0 1 26 0" fill="#c36219" />
    <rect x="10" y="1" width="13" height="19" rx="5" transform="rotate(22 16 11)" fill="#ff8d0a" />
    <rect x="2" y="12" width="28" height="18" rx="6" fill="#79453b" />
  </>,
  withdraw: <>
    <rect x="2" y="4" width="28" height="24" rx="6" fill={shade} />
    <path d="M2 12v-2a6 6 0 0 1 6-6h16a6 6 0 0 1 6 6v2Z" />
    <path d="M7 23h5m4 0h9" stroke="currentColor" strokeWidth="2.5" />
  </>,
  vip: <>
    <path d="M11 2h10q5 0 7 5l3 6q1 3-2 6L19 29q-3 3-6 0L3 19q-3-3-2-6l3-6q2-5 7-5" fill="#12526a" />
    <path d="m11 9 3 13h4l3-13" fill="none" stroke="#00bc8a" strokeWidth="2.6" />
  </>,
  history: <HistorySheet />,
  transaction: <g fill="#45e7b0" color="#45e7b0"><HistorySheet transaction /></g>,
  bookmark: <>
    <rect x="3" y="1" width="26" height="30" rx="6" fill="#80394b" />
    <path fill="#ff5e66" d="M11 1h10v14l-5-4-5 4Z" />
    <path d="M11 25h10m-5-6h5" stroke="#ff5e66" strokeWidth="2.4" />
  </>,
  payout: <>
    <path d="m9 10 6-7q4-5 8 0l6 9" fill="#ff910c" />
    <rect x="1" y="9" width="29" height="22" rx="6" fill="#804538" />
    <rect x="24" y="16" width="8" height="6" rx="2" fill="#ff8f0a" />
    <circle cx="7" cy="26" r="6" fill="#ff920a" />
    <path d="m4 26 2 2 4-4" fill="none" stroke={navy} strokeWidth="2" />
  </>,
  notification: <>
    <rect x="1" y="3" width="30" height="26" rx="7" fill={shade} />
    <path d="m9 11 5 4q2 1.5 4 0l5-4" fill="none" stroke="currentColor" strokeWidth="2" />
  </>,
  gift: <>
    <path d="M5 12h22v14q0 4-4 4H9q-4 0-4-4ZM7 6q2-8 9 0 7-8 9 0v4H7Z" fill={shade} />
    <rect x="1" y="6" width="30" height="7" rx="2" />
    <rect x="13" y="10" width="6" height="13" rx="2" />
  </>,
  coupon: <>
    <path d="m4 11 22-8 3 12-22 6Z" fill={shade} />
    <path d="M1 10h30v5a5 5 0 0 0 0 10v5H1v-5a5 5 0 0 0 0-10Z" />
    <path d="M12 14v12" stroke={shade} strokeWidth="2" strokeDasharray="2 3" />
  </>,
  chart: <>
    <path d="M3 30h26" stroke={shade} strokeWidth="2" />
    <rect x="2" y="10" width="6" height="15" rx="1.5" />
    <rect x="13" y="6" width="6" height="19" rx="1.5" />
    <rect x="24" y="1" width="6" height="24" rx="1.5" />
  </>,
  language: <>
    <circle cx="16" cy="16" r="15" />
    <path d="M11 1q-5 14 0 30M21 1q5 14 0 30M1 11q15-5 30 0M1 21q15 5 30 0" fill="none" stroke={navy} strokeWidth="2.4" />
  </>,
  settings: <>
    <path d="M12 2h8l1 4 4 2 4-1 3 7-4 3v2l3 3-4 6-5-2-2 1-1 4h-7l-1-4-3-2-4 2-4-6 4-3v-4l-4-2 4-6 4 1 3-1Z" fill={shade} />
    <circle cx="16" cy="16" r="6" />
  </>,
  feedback: <>
    <rect x="5" y="4" width="22" height="27" rx="5" fill={shade} />
    <rect x="11" y="1" width="10" height="6" rx="2" />
    <path d="M12 14h9m-9 6h6" stroke="currentColor" strokeWidth="2" />
  </>,
  announcement: <>
    <rect x="1" y="9" width="17" height="14" rx="4" fill={shade} />
    <path d="M14 9 27 2v27l-13-6ZM6 22h5l2 9H8Z" />
  </>,
  support: <>
    <path fill={shade} d="M16 1a15 15 0 1 0 0 30 15 15 0 0 0 9-3l6 1-2-7A15 15 0 0 0 16 1" />
    <rect x="8" y="11" width="16" height="11" rx="5" />
    <path d="M13 15v3m6-3v3" stroke={navy} strokeWidth="2" />
  </>,
  guide: <>
    <path d="M2 4q6-1 13 3v22q-6-4-13-3Z" fill={shade} />
    <path d="M17 7q7-4 13-3v22q-7-1-13 3Z" />
  </>,
  about: <>
    <path d="M2 10 16 2l14 8-14 7Z" />
    <path d="m2 12 13 7v12L2 24Z" fill={shade} />
    <path d="m30 12-13 7v12l13-7Z" fill="#4b79c5" />
  </>,
  badge: <>
    <circle cx="16" cy="16" r="13" fill="#fa717e" stroke="#ffcede" strokeWidth="2" />
    <path d="M2 13 10 7h12l8 6-14 16Z" fill="#ff9fa4" stroke="#fff" />
    <path d="m2 13 28 0M11 7l-1 6 6 15 6-15-1-6" stroke="#fff" fill="none" />
    <path d="m9 1 1.5 4.5L15 7l-4.5 1.5L9 13 7.5 8.5 3 7l4.5-1.5Z" fill="#fff" />
  </>,
  refresh: <path d="M3 14a12 12 0 0 1 21-5l4 6m0-8v8h-8M29 18a12 12 0 0 1-21 5l-4-6m0 8v-8h8" fill="none" stroke="currentColor" strokeWidth="2" />
};

export default function AccountIcon({ name, size = 28 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 32 32" fill="currentColor"
      strokeLinecap="round" strokeLinejoin="round">
      {artwork[name]}
    </svg>
  );
}
