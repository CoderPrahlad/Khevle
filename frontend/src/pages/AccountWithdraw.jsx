import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import client from '../api/client';
import { Loading, useRemote } from '../components/Member';
import AccountIcon from '../components/AccountIcon';
import { MethodIcon, money, WithdrawalRecord, NoRecords } from './AccountHistory';
import './AccountWithdraw.css';

const methods = { bank: 'BANK CARD', upi: 'UPI', usdt: 'USDT', arpay: 'ARPay' };
const empty = { trc20_address:'', upi_id: '', account_holder: '', account_number: '', ifsc_code: '' };
function validate(method, values) {
  if (method === 'usdt') {
    if (!/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(values.trc20_address)) return 'Enter a 34-character TRC20 address starting with T.';
    return;
  }
  if (method === 'upi') {
    if (values.upi_id.length > 128 || !/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9._-]{2,64}$/.test(values.upi_id))
      return 'Enter a valid UPI ID, for example name@upi.';
  } else {
    if (!/^\d{6,22}$/.test(values.account_number)) return 'Enter a 6–22 digit account number.';
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(values.ifsc_code)) return 'Enter an 11-character IFSC code.';
  }
}

function Beneficiary({ method, details, onSave, onCancel }) {
  const [error, setError] = useState('');
  function save(e) {
    e.preventDefault();
    const fields = Object.fromEntries([...new FormData(e.currentTarget)].map(([k,v]) => [k, v.trim()]));
    if (fields.ifsc_code) fields.ifsc_code = fields.ifsc_code.toUpperCase();
    const problem = validate(method, fields);
    if (problem) return setError(problem);
    onSave(fields);
  }
  return <form className="aw-details" onSubmit={save} autoComplete="off">
    {method === 'usdt' ?
      <label>USDT receiving address · TRON (TRC20)<input name="trc20_address" defaultValue={details.trc20_address} spellCheck={false} autoCapitalize="none" placeholder="T…" required /></label>
      : method === 'upi' ?
      <label>UPI ID<input name="upi_id" maxLength={128} defaultValue={details.upi_id} placeholder="name@upi" required /></label>
      : <>
        <label>Account holder<input name="account_holder" maxLength={100} defaultValue={details.account_holder} /></label>
        <label>Bank account number<input inputMode="numeric" name="account_number" maxLength={22} defaultValue={details.account_number} required /></label>
        <label>IFSC code<input name="ifsc_code" maxLength={11} defaultValue={details.ifsc_code} required /></label>
      </>}
    {error && <div role="alert">{error}</div>}
    <div><button type="button" onClick={onCancel}>Cancel</button><button type="submit">Use for this request</button></div>
  </form>;
}

export default function AccountWithdraw({ wallet, refresh, refreshing }) {
  const [method, setMethod] = useState('bank');
  const [details, setDetails] = useState(empty);
  const [editing, setEditing] = useState(false);
  const [amount, setInr] = useState('');
  const [usdt, setUsdt] = useState('');
  function setAmount(value) {
    setInr(value);
    setUsdt(/^\d+(?:\.\d{0,2})?$/.test(value) ? (Number(value)/92.1).toFixed(6) : '');
  }
  function changeUsdt(value) {
    if (!/^\d{0,5}(?:\.\d{0,6})?$/.test(value)) return;
    setUsdt(value);
    setInr(value && value!=='.' ? (Math.round(Math.round(Number(value)*1e6)*9210/1e6)/100).toFixed(2) : '');
    setError('');
    setReceipt(null);
  }
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const history = useRemote('/wallet/withdrawals?page=1', 6000);
  const records = Array.isArray(history.data?.withdrawals) ? history.data.withdrawals : null;
  const balance = wallet.data?.balance;
  const hasBalance = !wallet.error && Number.isFinite(balance);
  const supported = method === 'usdt' || method === 'upi' || method === 'bank';
  const destination = method === 'usdt' ? details.trc20_address : method === 'upi' ? details.upi_id : details.account_number;
  const amountError = !/^\d+(?:\.\d{1,2})?$/.test(amount) || Number(amount) < 1 || Number(amount) > 500000
    ? 'Enter ₹1.00 to ₹500,000.00 with up to two decimal places.'
    : Number(amount) > balance ? 'Insufficient available balance.' : '';
  const enabled = history.data?.withdrawalsEnabled === true;
  const ready = enabled && supported && !busy && !editing && !refreshing && hasBalance && !amountError &&
    !validate(method, details) && Array.isArray(records) && !history.error;

  function choose(next) {
    setMethod(next);
    setEditing(false);
    setError('');
    setReceipt(null);
    setAmount('');
  }

  async function submit(e) {
    e.preventDefault();
    if (!ready || locked.current) return;
    if (method==='usdt' && !window.confirm('Withdraw '+usdt+' USDT via TRC20 to '+destination+'? Wallet debit ₹'+amount)) return;
    locked.current = true;
    setBusy(true);
    setError('');
    setReceipt(null);
    try {
      const fields = method === 'usdt' ? {trc20_address: details.trc20_address, usdt_amount:Number(usdt)} : method === 'upi' ? { upi_id: details.upi_id } : {
        account_holder: details.account_holder, account_number: details.account_number, ifsc_code: details.ifsc_code
      };
      const { data } = await client.post('/wallet/withdrawals', {
        ...fields, amount: Number(amount), method, afterId: String(records[0]?.id ?? 0)
      }, { timeout: 12000 });
      if (!data?.success || !data.id || data.status !== 'pending') throw new Error();
      setReceipt(data.id);
      setAmount('');
      setDetails(empty);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not confirm this request. Check withdrawal history before retrying.');
      if (!err.response || err.response.status >= 500 || err.response.status === 409) setAmount('');
    } finally {
      await Promise.all([history.reload(), refresh()]);
      locked.current = false;
      setBusy(false);
    }
  }

  return <div className="ac-request">
    <div className="aw-balance">
      <div><AccountIcon name="wallet" size={18} /> Available balance</div>
      {hasBalance ? <strong>{money(balance)}<button type="button" disabled={busy || refreshing} onClick={refresh} aria-label="Refresh balance">
        <AccountIcon name="refresh" size={21} /></button></strong> : <Loading state={wallet}/>}
      <span aria-hidden="true">**** &nbsp; ****</span>
    </div>
    <div className="aw-methods">
      {['arpay', 'bank', 'upi', 'usdt'].map(key => <button key={key} type="button" disabled={busy}
        aria-pressed={key === method} onClick={() => choose(key)}>
        <MethodIcon method={key}/><span>{methods[key]}{key === 'arpay' && <small>Currently unavailable</small>}</span>
      </button>)}
    </div>
    {supported && editing ? <Beneficiary key={method} method={method} details={details} onCancel={() => setEditing(false)}
      onSave={fields => { setDetails({ ...details, ...fields }); setEditing(false); setError(''); }} />
      : <button type="button" disabled={busy || !supported} className="aw-add" onClick={() => setEditing(true)}>
        <span aria-hidden="true">{supported && destination ? '✓' : '+'}</span>
        {!supported ? 'ARPay' : method === 'usdt' ? (destination ? <b style={{overflowWrap:'anywhere',maxWidth:'96%'}}>{destination} · Edit</b> : 'Add TRC20 address') : destination
          ? (method === 'upi' ? destination : '•••• ' + destination.slice(-4) + ' · ' + details.ifsc_code) + ' · Edit'
          : method === 'upi' ? 'Add UPI' : 'Add a bank account number'}
      </button>}
    {!supported ? <div className="aw-info">{methods[method]} withdrawals are unavailable. Choose Bank Card, UPI or USDT.</div>
      : !destination && !editing && <div className="aw-info">Add beneficiary information to withdraw.</div>}
    <form className="aw-form" onSubmit={submit}>
      {method === 'usdt' && <h3><MethodIcon method="usdt"/> Select amount of USDT</h3>}
      <label className="aw-amount">₹
        <input aria-label="Withdrawal amount" inputMode="decimal" value={amount} maxLength={12}
          disabled={!supported || busy} onChange={e => {setAmount(e.target.value); setError(''); setReceipt(null);}}
          placeholder="Please enter the amount" required/>
      </label>
      {method === 'usdt' && <label className="aw-amount"><MethodIcon method="usdt"/><input inputMode="decimal" disabled={busy} value={usdt} onChange={e=>changeUsdt(e.target.value)} placeholder="Enter USDT amount" aria-label="USDT amount"/></label>}
      {method==="usdt"&&<div className="aw-line">TRC20 only <b>1 USDT = ₹92.10</b></div>}
      <div className="aw-line">Withdrawable balance <b>{money(hasBalance ? balance : null)}</b>
        <button type="button" disabled={busy || !supported || !hasBalance} onClick={() => {
          setAmount(Math.min(balance, 500000).toFixed(2)); setError(''); setReceipt(null);
        }}>All</button>
      </div>
      {supported && <div className="aw-line">Withdrawal amount requested <strong>{amount && !amountError ? money(amount) : '₹0.00'}</strong></div>}
      {(error || (amount && amountError)) && <div role="alert">{error || amountError}</div>}
      {receipt && <div className="aw-receipt" role="status">Withdrawal #{receipt} · {records?.find(row => String(row.id) === String(receipt))?.status || 'Submitted'}</div>}
      {history.error ? <div role="alert">Cannot check withdrawals. <button type="button" onClick={()=>history.reload()}>Retry</button></div>
        : records && !enabled && <div className="aw-info" role="status">Withdrawals are paused while payment verification is unavailable.</div>}
      <button className="aw-submit" disabled={!ready}>{busy ? 'Submitting…' : 'Withdraw'}</button>
    </form>
    <section className="aw-notes">
      <ul>
        <li>Withdrawal amount range <b>₹1.00–₹500,000.00</b></li>
        {method==='usdt'?<li>Verify your receiving address and TRC20 network. Payment is sent manually after review.</li>:<li>Check the account number, IFSC or UPI ID before submitting your request.</li>}
        <li>Requests are reviewed before payment. Check withdrawal history for the latest status.</li>
      </ul>
    </section>
    <h3><AccountIcon name="history" size={21}/> Withdrawal history</h3>
    {history.data != null && !Array.isArray(records)
      ? <button className="member-alert" onClick={history.reload}>History unavailable · Retry</button>
      : <Loading state={history}/>}
    {records?.length === 0 && <NoRecords/>}
    {records?.slice(0, 3).map(item => <WithdrawalRecord key={item.id} item={item}/>)}
    <div className="aw-links"><Link to="/wallet?from=withdraw">Deposit</Link><Link to="/wallet?view=history&from=withdraw">Deposit history</Link></div>
  </div>;
}
