import Logo from './Logo';
import './TabTransition.css';

export function LogoSpinner() {
  return <div className="club-tab-overlay" role="status" aria-label="Opening page">
    <div className="club-tab-logo"><Logo/></div>
  </div>;
}
