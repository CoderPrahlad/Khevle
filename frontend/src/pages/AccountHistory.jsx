import useAuthStore from '../store/authStore';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon, Loading, useRemote } from '../components/Member';
import { inputIST, periodId } from '../../../shared/ist.mjs';
import './AccountHistory.css';

export const money = (value,unit='₹') => value == null ? '—' : unit + Number(value).toLocaleString('en-US', {
  minimumFractionDigits: 2, maximumFractionDigits: 2
});
const dateTime = value => inputIST(value).replace('T', ' ') || '—';
const methods = { arpay: 'ARPay', bank: 'BANK CARD', upi: 'UPI', usdt: 'USDT' };
const states = { pending: 'Pending', processing: 'Processing', approved: 'Approved', successful: 'Successful', rejected: 'Rejected', failed: 'Failed' };
const aliases = { completed: 'successful', success: 'successful', paid: 'successful',
  declined: 'rejected', cancelled: 'failed', canceled: 'failed' };
const types = {
  deposit: 'Deposit', withdrawal: 'Withdrawal', withdrawal_refund: 'Withdrawal refund',
  bet: 'Bet', win: 'Win', refund: 'Refund', bonus: 'Bonus', referral: 'Referral', adjustment: 'Adjustment'
};
const categories = { lottery: 'Lottery', casino: 'Casino', fishing: 'Fishing', rummy: 'Rummy' };

export function MethodIcon({ method }) {
  return <span aria-hidden="true" className={'ah-icon ah-' + method}>
    {method === 'upi' ? 'UPI' : method === 'usdt' ? '₮' : method === 'all' ? '⠿' : ''}
  </span>;
}

export function NoRecords() {
  return <div className="ah-empty" role="status">
    <svg viewBox="0 0 230 140" width="215" aria-hidden="true">
      <defs>
        <linearGradient id="ah-paper" x2="0" y2="1">
          <stop stopColor="#615e6c"/><stop offset="1" stopColor="#242137"/>
        </linearGradient>
      </defs>
      <ellipse cx="114" cy="111" rx="86" ry="16" fill="#19172c"/>
      <path fill="#222034" d="M6 63Q26 31 47 39T94 21L166 43Q209 42 225 71Z"/>
      <path fill="#302f41" d="M93 20h67q10 0 10 17h-18v71H85V28Z"/>
      <path fill="url(#ah-paper)" d="M77 30q0-10 10-10h72q-9 0-9 11v67q0 15-14 15H67q10-2 10-17Z"/>
      <path fill="#322f41" d="M59 92h65q0 21 14 21H76q-17 0-17-21M159 86h31v26h-31Z"/>
      <path fill="#898697" d="m45 47 27 8-5 5 4 7Z"/>
      <path fill="none" stroke="#868098" strokeDasharray="2 3" d="M67 60q31 26 52 2t-10-1q-1 15 54-13"/>
      <path fill="#484658" d="M34 113v-8q-17 0 1-33 17 31 1 33v8M197 114v-6q-10 0 2-20 9 20 0 20v6Z"/>
    </svg>
    No data
  </div>;
}

export function WithdrawalRecord({ item }) {
  const key = item.status?.toLowerCase();
  const status = aliases[key] || key;
  return <article className="ah-record">
    <header><strong>Withdraw</strong><b className={'ah-state ' + status}>{states[status] || item.status}</b></header>
    <dl>
      <div><dt>Withdrawal amount</dt><dd>{money(item.amount)}</dd></div>
      {item.method==='usdt'&&<>
        <div><dt>USDT · TRC20</dt><dd>{item.usdt_amount}</dd></div>
        <div><dt>Address</dt><dd style={{overflowWrap:'anywhere'}}>{item.trc20_address}</dd></div>
        {item.txid&&<div><dt>TxID</dt><dd style={{overflowWrap:'anywhere'}}>{item.txid}</dd></div>}
      </>}
      <div><dt>Payment method</dt><dd>{methods[item.method] || item.method}</dd></div>
      <div><dt>Time</dt><dd>{dateTime(item.created_at)}</dd></div>
      <div><dt>Order number</dt><dd>{item.id}</dd></div>
      {item.admin_note && <div><dt>Remarks</dt><dd>{item.admin_note}</dd></div>}
    </dl>
  </article>;
}

function TransactionRecord({ item, format }) {
  const credit = item.direction === 'credit';
  const title = types[item.type] || item.type || 'Wallet entry';
  return <article className="ah-record ah-ledger">
    <header><strong>{title}</strong><span>Posted</span></header>
    <dl>
      <div><dt>Detail</dt><dd>{title} · {item.bucket}</dd></div>
      <div><dt>Time</dt><dd>{dateTime(item.created_at)}</dd></div>
      <div><dt>{credit ? 'Credit' : 'Debit'}</dt><dd className={credit ? 'ah-green' : 'ah-red'}>{credit ? '+' : '−'}{format(item.amount)}</dd></div>
      <div><dt>Balance</dt><dd>{format(item.balance_after)}</dd></div>
    </dl>
    <div className="ah-txn">Transaction ID<span>{item.txn_id}</span></div>
  </article>;
}

function BetRecord({ item, format }) {
  const { game, result, seconds, status, stake, payout, choice, points } = item;
  const [type, selection] = choice?.split(':') || [];
  const settled = stake != null && payout != null;
  const label = { won: 'Win', lost: 'Lose' }[status] || status;
  const duration = seconds < 60 ? seconds + 'sec' : seconds / 60 + ' Min';
  const number = result?.[0];
  const single = game === 'wingo' || game === 'trx';
  const summary = single ? (number >= 5 ? 'Big' : 'Small') :
    game === 'moto' ? 'Podium' : 'Sum ' + result?.reduce((a, b) => a + b, 0);
  return <article className="ah-bet">
    <header>
      <div>
        {seconds ? <Link to={'/game/' + game}>{item.title}</Link> : <strong>{item.title}</strong>}
        <time>{!item.submitted_at && 'Draw · '}{dateTime(item.submitted_at || item.closes_at)}</time>
      </div>
      <span className={'ah-state ' + status}>{label}</span>
    </header>
    <dl>
      <div><dt>Type</dt><dd>{seconds ? duration + ' · ' + type : item.title}</dd></div>
      <div><dt>Period</dt><dd>{item.period || periodId(item.closes_at)}</dd></div>
      <div><dt>Order number</dt><dd>{item.id}</dd></div>
      {item.admin_note && <div><dt>Remarks</dt><dd>{item.admin_note}</dd></div>}
      {choice && <div><dt>Select</dt><dd>{selection || choice}</dd></div>}
      <div><dt>Total bet</dt><dd>{stake == null ? 'Practice' : format(stake)}</dd></div>
    </dl>
    {seconds && <div className="ah-result">
      <strong>Lottery results</strong>
      {result ? <div className="ah-balls">
        {result.map((digit, i) => <b key={i} className={'ah-ball ' + (digit % 2 ? 'odd' : 'even')}>{digit}</b>)}
        <span className={summary === 'Small' ? 'small' : ''}>{summary}</span>
      </div> : <div>{status === 'pending' ? 'Pending' : 'Result archived'}</div>}
    </div>}
    {stake != null ? <div className="ah-totals">
      <div>{format(stake)}<small>Actual amount</small></div>
      <div>{format(payout)}<small>Winnings</small></div>
      <div>—<small>Handling fee</small></div>
      <div><span className={settled ? (payout >= stake ? 'ah-green' : 'ah-red') : ''}>{settled ? format((Math.round(payout*100) - Math.round(stake*100))/100) : '—'}</span><small>Profit/loss</small></div>
    </div> : points != null && <div>Practice points · {points}</div>}
  </article>;
}

const views = {
  bets: { endpoint: '/wallet/bets', Record: BetRecord },
  transactions: { endpoint: '/wallet/inr/history', Record: TransactionRecord },
  withdrawals: { endpoint: '/wallet/withdrawals', Record: WithdrawalRecord }
};

export default function AccountHistory({ kind, vip = false }) {
  const demo = useAuthStore(s => s.user?.demo);
  const format = value => money(value,demo ? '₹' : '₹');
  const { endpoint, Record } = views[kind];
  const games = kind === 'bets';
  const cashouts = kind === 'withdrawals';
  const tabs = games ? categories : cashouts ? { all: 'All', ...methods } : null;
  const [tab, setTab] = useState(games ? 'lottery' : 'all');
  const [filter, setFilter] = useState('');
  const [date, setDate] = useState('');
  const [page, setPage] = useState(1);
  const query = new URLSearchParams({ page });
  const field = games ? 'game' : cashouts ? 'status' : 'type';
  if (filter || vip) query.set(field, vip ? 'vip' : filter);
  if (date) query.set('date', date);
  if (tab !== 'all') query.set(games ? 'category' : 'method', tab);
  const state = useRemote(endpoint + '?' + query, games ? 30000 : 6000);
  const data = state.data;
  const items = Array.isArray(data?.[kind]) ? data[kind] : null;
  const pages = data ? Math.ceil(data.total / data.size) : 0;
  const options = games ? data?.options || [] : Object.entries(cashouts ? states : types).map(([code,title]) => ({code, title}));

  function changePage(number) {
    setPage(number);
    window.scrollTo(0, 0);
  }
  return <div className="ah-page">
    {tabs && <div className={'ah-tabs ' + (games ? 'ah-categories' : '')}>
      {Object.entries(tabs).map(([value, name]) => (
        <button key={value} type="button" aria-pressed={value === tab}
          onClick={e => {
            e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            setTab(value);
            setFilter('');
            changePage(1);
          }}>
          {games ? <Icon name={{lottery:'medal', casino:'trophy', fishing:'gift', rummy:'list'}[value]} size={21} /> : <MethodIcon method={value}/>}
          {name}
        </button>
      ))}
    </div>}
    {!vip && <div className="ah-filters">
      <label>
        <select aria-label={field} value={filter} onChange={e => { setFilter(e.target.value); changePage(1); }}>
          <option value="">All</option>
          {options.map(({code, title}) => <option key={code} value={code}>{title}</option>)}
        </select>
      </label>
      <label className="ah-date">
        <span>{date || 'Choose a date'}</span>
        <input type="date" aria-label="Choose a date" value={date} onChange={e => { setDate(e.target.value); changePage(1); }}/>
        {date && <button aria-label="Clear date" onClick={() => { setDate(''); changePage(1); }}>×</button>}
      </label>
    </div>}
    {data != null && !items
      ? <button className="member-alert" onClick={state.reload}>History unavailable · Retry</button>
      : <Loading state={state}/>}
    {items?.length === 0 && !state.error && <NoRecords/>}
    {items?.map(item => <Record format={format} key={item.txn_id || item.id} item={item}/>)}
    {(pages > 1 || page > 1) && <div className="ah-pages">
      <button disabled={page <= 1} aria-label="Previous page" onClick={() => changePage(page - 1)}>‹</button>
      {page} / {Math.max(page, pages)}
      <button disabled={page >= pages} aria-label="Next page" onClick={() => changePage(page + 1)}>›</button>
    </div>}
  </div>;
}
