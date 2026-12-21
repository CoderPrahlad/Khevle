import { useEffect, useState } from 'react';
import { api } from './api.js';

const small = { width: 'auto', margin: '0 0 0 8px', padding: '6px 12px' };

export default function CoinRequests({ canAdjust,onChange }) {
  const [list, setList] = useState([]);
  const [error, setError] = useState('');

  const load = () =>
    api('/coin-requests')
      .then((d) => setList(d.requests))
      .catch((e) => setError(e.message));

  useEffect(() => { load(); }, []);

  async function review(id, action) {
    setError('');
    try {
      await api(`/coin-requests/${id}`, { method: 'PATCH', body: JSON.stringify({ action }) });
      onChange();
    } catch (e) {
      setError(e.message);
    }
    load();
  }

  return (
    <div style={{ background: '#1a1f4d', borderRadius: 14, padding: 16, marginTop: 12 }}>
      <strong>Pending coin requests ({list.length})</strong>
      <button style={small} onClick={load}>Refresh</button>
      {error && <p className="error">{error}</p>}
      {list.map((r) => (
        <p key={r.id}>
          {r.mobile} | {Number(r.amount)} coins
          {canAdjust && <><button style={small} onClick={() => review(r.id, 'approve')}>Approve</button>
          <button style={small} onClick={() => review(r.id, 'reject')}>Reject</button></>}
        </p>
      ))}
    </div>
  );
}
