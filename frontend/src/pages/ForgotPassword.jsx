import Logo from '../components/Logo';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { forgotPassword, resetPassword } from '../api/auth';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const input = 'w-full rounded-xl border border-secondary/40 bg-panel px-4 py-3 outline-none focus:border-gold';

  async function handleSubmit(e) {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      if (step === 1) {
        await forgotPassword(phone);
        setStep(2);
      } else {
        await resetPassword(phone, otp, password);
        navigate('/login');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Request failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="px-5 pt-10">
      <Link to="/"><Logo/></Link>
      <h1 className="mb-6 text-2xl font-bold">Password reset</h1>
      {error && <p className="mb-4 text-sm text-red-400">{error}</p>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <input className={input} type="tel" maxLength={10} placeholder="10 digit mobile number"
          value={phone} onChange={(e) => setPhone(e.target.value)} disabled={step === 2} required />
        {step === 2 && (
          <>
            <input className={input} maxLength={6} placeholder="6 digit OTP"
              value={otp} onChange={(e) => setOtp(e.target.value)} required />
            <input className={input} type="password" minLength={6} placeholder="Naya password"
              value={password} onChange={(e) => setPassword(e.target.value)} required />
          </>
        )}
        <button disabled={loading} className="w-full rounded-full bg-grad-brand py-3 font-bold disabled:opacity-50">
          {step === 1 ? 'OTP Bhejo' : 'Password badlo'}
        </button>
      </form>
      <Link to="/login" className="mt-4 block text-center text-sm text-gold">‹ Login</Link>
    </div>
  );
}
