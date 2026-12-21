import {useLanguage} from '../Language';
import { NavLink } from 'react-router-dom';
import './BottomNav.css';

const items = [
  ['/', 'Home', 'home'],
  ['/activity', 'Activity', 'activity'],
  ['/promotion', 'Promotion', 'diamond'],
  ['/wallet', 'Wallet', 'wallet'],
  ['/account', 'Account', 'account']
];

export default function BottomNav() {
  const {t}=useLanguage();
  return (
    <nav aria-label="Main navigation" className="club-nav fixed bottom-0 left-1/2 z-40 w-full max-w-[400px] -translate-x-1/2">
      <svg className="club-nav-surface" viewBox="0 0 400 70" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="club-nav-blue" x2="0" y2="1">
            <stop stopColor="#102c70" />
            <stop offset="1" stopColor="#050a30" />
          </linearGradient>
          <radialGradient id="club-nav-halo">
            <stop stopColor="#00caff" />
            <stop offset=".55" stopColor="#1053ac" />
            <stop offset="1" stopColor="#040a24" />
          </radialGradient>
        </defs>
        <path fill="url(#club-nav-blue)" d="M0 1 Q200 19 400 1 V70 H0Z" />
        <path stroke="#598bcb" fill="none" d="M0 1 Q200 19 400 1" />
        <path fill="url(#club-nav-halo)" stroke="#07598e" d="M129 9 Q200 12 271 9 L259 34 H141Z" />
      </svg>
      <div className="club-nav-links">
        {items.map(([to, label, icon]) => (
          <NavLink key={to} to={to} end className={icon === 'diamond' ? 'club-promotion' : undefined}>
            <img src={`/images/navigation/${icon}.webp`} alt="" draggable="false" />
            <span>{t(label)}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
