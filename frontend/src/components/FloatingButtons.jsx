import {Link} from 'react-router-dom';
import {useSite} from './Site';
import useAuthStore from '../store/authStore';

export default function FloatingButtons(){
  const {telegramUrl}=useSite();
  const signedIn=useAuthStore(s=>Boolean(s.accessToken));
  return <nav className="club-shortcuts" aria-label="Contact">
    {telegramUrl&&<a href={telegramUrl} target="_blank" rel="noopener noreferrer" aria-label="Telegram" title="Telegram">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle fill="#25a9e5" cx="32" cy="32" r="32"/>
        <path fill="#fff" d="M12 30L49 15Q53 14 52 19L46 48Q45 52 41 50L28 40Q26 38 29 35L43 22Q44 20 41 22L23 34Q21 36 18 35L12 33Q8 32 12 30"/>
      </svg>
    </a>}
    <Link to={signedIn?'/account?view=Support':'/login'} state={{support:true}} title="Customer Service" aria-label="Customer Service">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id="robotCase" x2=".4" y2="1"><stop stopColor="white"/><stop offset=".7" stopColor="#d8e1ff"/><stop offset="1" stopColor="#8e86ff"/></linearGradient>
          <linearGradient id="robotGlass"><stop stopColor="#1426a3"/><stop offset="1" stopColor="#714dfa"/></linearGradient>
        </defs>
        <circle fill="#f5f7ff" cx="32" cy="32" r="32"/>
        <path d="M32 18V9M9 36C7 3 57 3 55 36" stroke="#786aff" strokeWidth="3" fill="none"/>
        <circle cx="32" cy="8" r="3" fill="#729eff"/>
        <rect fill="url(#robotCase)" x="10" y="14" width="44" height="40" rx="17"/>
        <rect fill="url(#robotGlass)" x="14" y="22" width="36" height="21" rx="10"/>
        <path d="M24 30v4m16-4v4" stroke="#9cffff" strokeWidth="4" strokeLinecap="round"/>
        <path d="M29 36q3 4 6 0" stroke="white" strokeWidth="1.5" fill="none"/>
        <path d="M55 39q0 12-17 11" stroke="#6753dd" strokeWidth="2" fill="none"/>
        <path d="M8 29v10m48-10v10m-19 11h2" stroke="#665cff" strokeWidth="6" strokeLinecap="round"/>
      </svg>
    </Link>
  </nav>;
}
