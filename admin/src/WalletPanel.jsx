import { useEffect, useRef, useState } from 'react';
import { api } from './api.js';

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

import {when} from '../../shared/ist.mjs';
export default function WalletPanel({ user, canAdjust, onClose, onChange }) {
  const [list, setList] = useState([]);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const requestId = useRef(newId()); // double click par coins do baar na judein

  const load = () =>
    api(`/users/${user.id}/transactions`)
      .then((d) => setList(d.transactions))
      .catch((e) => setMessage(e.message));

  useEffect(() => { load(); }, []);

  async function send(direction) {
    setBusy(true);
    setMessage('');
    try {
      const r = await api(`/users/${user.id}/coins`, {
        method: 'POST',
        body: JSON.stringify({ direction, amount, note, requestId: requestId.current }),
      });
      requestId.current = newId();
      setMessage(`Ho gaya. Naya balance: ${r.balanceAfter}`);
      setAmount('');
      setNote('');
      load();
      onChange();
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }

  const changed = (setter) => (e) => { setter(e.target.value); requestId.current = newId(); };

  return (
    <div style={{ background: '#1a1f4d', borderRadius: 14, padding: 16, marginTop: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <strong>{user.mobile}: demo coins</strong>
        <button style={{ width: 'auto', margin: 0, padding: '4px 12px' }} onClick={onClose}>Band karein</button>
      </div>
      {canAdjust && <><input type="number" min="1" max="100000" placeholder="Amount" value={amount} onChange={changed(setAmount)} />
      <input placeholder="Note (kyun de rahe hain)" value={note} onChange={changed(setNote)} />
      <div style={{ display: 'flex', gap: 8 }}>
        <button disabled={busy} onClick={() => send('credit')}>Coins jodein</button>
        <button disabled={busy} onClick={() => send('debit')}>Coins ghatayein</button>
      </div>
      </>}
      {message && <p>{message}</p>}
      <div style={{ maxHeight: 220, overflowY: 'auto', fontSize: 14, marginTop: 8 }}>
        {list.length === 0 && <p>Abhi koi transaction nahi.</p>}
        {list.map((t) => (
          <p key={t.txn_id} style={{ margin: '6px 0' }}>
            {when(t.created_at)} | {t.direction === 'credit' ? '+' : '-'}
            {Number(t.amount).toFixed(2)} | balance {Number(t.balance_after).toFixed(2)} | {t.note || t.type}
          </p>
        ))}
      </div>
    </div>
  );
}
