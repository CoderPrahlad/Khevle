import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';

// UI only. Wired to /api/auth in Step 6.
export default function AuthForm({ mode }) {
  const isReg = mode === 'register';
  const input = 'w-full rounded-xl border border-secondary/40 bg-panel px-4 py-3 text-sm outline-none focus:border-gold';
  return (
    <div className="px-5 pt-8">
      <Link to="/"><Logo /></Link>
      <h1 className="mt-8 text-2xl font-bold">{isReg ? 'Register' : 'Log in'}</h1>
      <p className="mt-1 text-sm text-muted">{isReg ? 'Create your account (18+ only).' : 'Welcome back.'}</p>
      <div className="mt-6 space-y-4">
        <input className={input} placeholder="Mobile number" inputMode="numeric" maxLength={10} />
        <input className={input} type="password" placeholder="Password" />
        {isReg && <input className={input} placeholder="Referral code (optional)" />}
        {isReg && (
          <label className="flex items-start gap-2 text-xs text-muted">
            <input type="checkbox" className="mt-0.5" /> I am 18 or older and agree to the Terms & Responsible Gaming policy.
          </label>
        )}
        <button type="button" className="w-full rounded-full bg-grad-brand py-3 font-bold">{isReg ? 'Register' : 'Log in'}</button>
      </div>
      <p className="mt-6 text-center text-sm text-muted">
        {isReg ? 'Already have an account? ' : "Don't have an account? "}
        <Link className="font-semibold text-gold" to={isReg ? '/login' : '/register'}>{isReg ? 'Log in' : 'Register'}</Link>
      </p>
    </div>
  );
}
