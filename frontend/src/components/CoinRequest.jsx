import { useEffect, useState } from 'react';
import { getRequests, requestCoins } from '../api/wallet';

export default function CoinRequest() {
  const [amount, setAmount] = useState('');
  const [list, setList] = useState([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => getRequests().then((r) => setList(r.data.requests)).catch(() => {});
  useEffect(() => { load(); }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const { data } = await requestCoins(Number(amount));
      setMessage(data.message);
      setAmount('');
      load();
    } catch (err) {
      setMessage(err.response?.data?.error || 'Request fail ho gayi');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6 rounded-card bg-panel p-3">
      <h2 className="text-base font-bold">Demo coins maangein</h2>
      <p className="text-xs text-muted">Muft testing coins. Inki koi cash value nahi.</p>
      <form onSubmit={handleSubmit} className="mt-2 flex gap-2">
        <input type="number" min="1" max="10000" required placeholder="Amount"
          value={amount} onChange={(e) => setAmount(e.target.value)}
          className="min-w-0 flex-1 rounded-xl border border-secondary/40 bg-bg px-3 py-2 outline-none" />
        <button disabled={busy} className="rounded-full bg-grad-brand px-5 text-sm font-semibold disabled:opacity-50">Request</button>
      </form>
      {message && <p className="mt-2 text-sm text-gold">{message}</p>}
      {list.map((r) => (
        <p key={r.id} className="mt-1 flex justify-between text-sm">
          <span>{Number(r.amount)} coins</span>
          <span className="text-muted">{r.status}</span>
        </p>
      ))}
    </div>
  );
}