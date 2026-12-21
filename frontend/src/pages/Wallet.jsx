import Logo from '../components/Logo';
import useAuthStore from '../store/authStore';
import useWallet from '../store/walletStore';
import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { MemberPage, Panel, when, useRemote } from '../components/Member';
import './Wallet.css';
import client from '../api/client';

const AMOUNTS = [100, 200, 500, 1000, 10000, 30000, 50000];

const PAYMENT_METHODS = [
  { id: 'upi-qr', label: 'UPI-QR', mode: 'qr' },
  { id: 'innate-qr', label: 'Innate UPI-QR', mode: 'qr' },
  { id: 'upi-qr-pay', label: 'UPI-QR PAY', mode: 'qr' },
  { id: 'paytm-qr', label: 'PAYTM-QR', mode: 'qr' },
  { id: 'usdt', label: 'USDT' },
  { id: 'arpay', label: 'ARPay', preview:true }
];

// Compact decorative mark. The scannable QR belongs on checkout.
function QrMethodIcon({id}) {
  const paytm = id === 'paytm-qr';
  return <svg className="wallet-scan-icon" viewBox="0 0 64 64" aria-hidden="true">
    <rect width="64" height="64" rx="15" fill="#fff"/>
    {paytm ?
      <text x="32" y="18" textAnchor="middle" fontFamily="Arial,sans-serif" fontSize="15" fontWeight="900" fill="#002970">pay<tspan fill="#00baf2">tm</tspan></text>
      : <g transform="translate(10 6) scale(.92)">
        <path fill="#3b465a" d="M4 0h3L4 9h9l3-9h3l-4 12H0zm17 0h14l-3 8h-10l-1.5 4h-3l2.5-7h10l1-2H20zm16 0h3l-4 12h-3z"/>
        <path fill="#009b55" d="M45 0l3 6-8 6z"/><path fill="#ff7600" d="M42 0l3 6-8 6z"/>
      </g>}
    <g fill="#13234b" transform="translate(15 23)">
      {['0 0','20 0','0 20'].map(pos => <g key={pos} transform={'translate('+pos+')'}>
        <rect width="14" height="14" rx="3"/>
        <rect x="3" y="3" width="8" height="8" rx="1" fill="white"/>
        <rect x="5" y="5" width="4" height="4" rx="1"/>
      </g>)}
      <path d="M16 0h2v6h-2zM16 9h2v9H9v-2h7zM0 16h6v2H0zM16 21h3v6h-3zM16 30h4v4h-4zM22 20h5v4h-5zM30 17h4v9h-4zM22 27h5v4h-5zM27 31h7v3h-7z"/>
    </g>
    {id === 'innate-qr' && <path d="M10 40h44" stroke="#8b5cf6" strokeWidth="3" strokeLinecap="round"/>}
    {id === 'upi-qr-pay' && <g><circle cx="49" cy="48" r="11" fill="#009b7d"/><path d="M51 40l-9 10h6l-1 6 9-11h-6z" fill="white"/></g>}
  </svg>;
}

function WalletSymbol({name}) {
  const paths = {
    channel: 'M2 15 14 3q2-2 4 0l3 3q2 2 0 4L9 22H5l-3-3zM4 12l8 8 2-2-8-8zM13 22h10v-2h-8z',
    amount: 'M2 15V7q0-2 2-3l10-3q2 0 2 2v3h4q2 0 2 2v3h-6a4 4 0 0 0 0 8h6q0 3-3 3H9a6 6 0 0 0-7-7M4 6h10V3zM16 13h7v4h-7a2 2 0 0 1 0-4M5 16a4 4 0 1 0 .01 0',
    book: 'M5 1h14v15H5a3 3 0 0 0 0 6h16V2h1v22H5q-4 0-4-4V5q0-4 4-4M5 18h13v2H5z',
    history: 'M1 1h18v3h3v19H5V5h12V3H3v16h1v2H1zM9 10v1h9v-1zM9 14v1h7v-1z'
  };
  return <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="#639eff" fillRule="evenodd" d={paths[name]}/></svg>;
}

function MethodIcon({id}) {
  if (id !== 'usdt' && id !== 'arpay') return <QrMethodIcon id={id}/>;
  return <svg className="wallet-method-icon" viewBox="0 0 48 48" aria-hidden="true">
    {id === 'usdt' ? <>
      <circle cx="24" cy="24" r="24" fill="#00ae8d"/>
      <path fill="white" d="M12 10h24v6h-9v22h-6V16h-9z"/>
      <ellipse cx="24" cy="23" rx="15" ry="3" fill="none" stroke="white" strokeWidth="1.4"/>
    </> : <path fill="#ffc508" d="M2 41 17 7h11l17 34H35L22 16l-8 17h9l3-5 4 7-3 6Z"/>}
  </svg>;
}

const inr = v => (Math.round(Math.round(Number(v)*100)*9210/100)/100).toFixed(2);
const validUsdt = v => /^\d{1,6}(\.\d{1,2})?$/.test(v) && Number(v)>=10 && Number(v)<=100000;

function UsdtForm({value, change}) {
  return <>
    <section className="wallet-block">
      <h2><span className="usdt-icon">₮</span> Select amount of USDT</h2>
      <div className="wallet-presets usdt-grid">
        {[100,500,1000,5000,10000,20000,30000,50000,80000,100000].map(n =>
          <button key={n} type="button" aria-pressed={Number(value) === n} onClick={() => change(String(n))}>
            <span className="usdt-icon">₮</span> {n >= 1000 ? n/1000 + 'K' : n}
          </button>)}
      </div>
      <div className="wallet-amount">
        <span className="usdt-icon">₮</span>
        <input aria-label="USDT amount" inputMode="decimal" placeholder="Please enter USDT amount"
          value={value} onChange={e => change(e.target.value)} />
        <button type="button" aria-label="Clear USDT amount" onClick={() => change('')}>×</button>
      </div>
      <div className="wallet-amount">₹
        <input readOnly aria-label="Estimated INR" placeholder="1 USDT = ₹92.10"
          value={validUsdt(value) ? inr(value) : ''}/>
      </div>
      {value && !validUsdt(value) && <p role="alert">Enter 10 to 100,000 USDT with up to two decimals.</p>}
    </section>
    <section className="wallet-block">
      <h2><WalletSymbol name="book"/> Recharge instructions</h2>
      <ul>
        <li>Minimum deposit is 10 USDT.</li>
        <li>Selected network is TRON (TRC20).</li>
        <li>1 USDT = ₹92.10. Submit your transaction ID and screenshot for admin review.</li>
      </ul>
    </section>
  </>;
}

async function compressReceipt(file) {
  if (!file || !['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10*1024*1024)
    throw Error('Choose a JPG, PNG or WebP screenshot up to 10 MB.');
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const scale = Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
  canvas.width = Math.round(bitmap.width*scale);
  canvas.height = Math.round(bitmap.height*scale);
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  bitmap.close();
  for (const quality of [.88,.72,.55]) {
    const data = canvas.toDataURL('image/jpeg',quality);
    if (data.length <= 900000) return data;
  }
  throw Error('Choose a smaller screenshot.');
}

function Trc20Page({value, back, done}) {
  const {data,error,reload} = useRemote('/payments/trc20');
  const [busy,setBusy] = useState(false);
  const [notice,say] = useState('');
  const [copied,setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(data.address);
      setCopied(true);
    } catch {
      document.getElementById('tron-address').select();
      say('Address selected. Use your device’s Copy action.');
    }
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const form = new FormData(e.currentTarget);
    setBusy(true);
    say('');
    try {
      const image = await compressReceipt(form.get('receipt'));
      await client.post('/payments/trc20',{quantity:value,address:data.address,reference:form.get('reference').trim(),image});
      done();
    } catch (err) {
      say(err.response?.data?.error || err.message || 'Could not submit. Please retry.');
      setBusy(false);
    }
  }
  return <MemberPage title="USDT · TRC20" backTo={back}>
    <div className="tron-pay">
      {!validUsdt(value) ? <p>Go back and select a valid USDT amount.</p> :
       error ? <button onClick={reload}>{error} · Retry</button> :
       !data ? <p>Loading receiving address…</p> : <>
        <section>
          <strong><span className="usdt-icon">₮</span> {value} USDT</strong>
          <p>₹{inr(value)} · 1 USDT = ₹92.10</p>
          <img src={data.qr} alt="TRC20 receiving address QR code"/>
          <b>TRON · TRC20 only</b>
          <input id="tron-address" aria-label="Receiving address" readOnly value={data.address} onFocus={e=>e.target.select()}/>
          <button type="button" onClick={copy}>{copied ? '✓ Copied' : 'Copy address'}</button>
        </section>
        <form onSubmit={submit}>
          <h2>Payment confirmation</h2>
          <label>Reference number (TxID)
            <input required name="reference" maxLength={64} placeholder="Enter payment reference"/>
          </label>
          <label>Payment screenshot
            <input required type="file" name="receipt" accept="image/jpeg,image/png,image/webp"/>
          </label>
          <p>JPG, PNG or WebP · up to 10 MB</p>
          <p>Wallet credit follows admin approval.</p>
          {notice && <p role="alert">{notice}</p>}
          <button disabled={busy}>{busy ? 'Submitting…' : 'Submit payment'}</button>
        </form>
      </>}
    </div>
  </MemberPage>;
}

function ArWalletInfo() {
  const [dialog, setDialog] = useState(null);
  const navigate = useNavigate();
  const activate = () => setDialog('Activate AR wallet');
  return <section className="ar-info">
    <button type="button" className="ar-rules" onClick={() => setDialog('AR Pay transaction rules')}>
      <WalletSymbol name="book"/> AR Pay transaction rules <span>Check ?</span>
    </button>
    <div className="ar-status">
      <MethodIcon id="arpay"/>
      <span>Your AR wallet has not been activated yet</span>
      <button type="button" onClick={activate}>Activate AR wallet</button>
    </div>
    <article>
      <h2><WalletSymbol name="amount"/> AR Wallet</h2>
      <p>AR Wallet is a third-party payment service that uses ARB digital currency.</p>
      <p>ARPay is currently in preview. Activation and transfers are unavailable.</p>
      <button type="button" onClick={activate}>How to activate AR wallet ?</button>
      <h3>AR wallet features</h3>
      <p>When available, ARPay will appear as a separate recharge option alongside UPI and USDT.</p>
      <p>Before making a transfer, check the currency, fees and amount you will receive. Keep your transaction reference for support.</p>
      <p>Never share your wallet password, PIN or OTP with anyone.</p>
      <button type="button" className="ar-activate" onClick={activate}>Activate AR wallet</button>
    </article>
    {dialog && <Panel title={dialog} onClose={() => setDialog(null)}>
      <p className="my-4">{dialog === 'Activate AR wallet'
        ? 'Activation is not available yet. Contact customer service for availability and setup instructions.'
        : 'ARPay deposits and withdrawals are disabled. No wallet credit or bonus is issued in preview. Do not send funds.'}</p>
      <button type="button" className="member-primary" onClick={() => navigate('/account?view=Support')}>Customer service</button>
    </Panel>}
  </section>;
}

const CHANNELS = [
  { id: 'sg-pay', name: 'SG-pay', range: 'Balance:100 - 50K' },
  { id: 'tb-pay', name: 'TB-pay', range: 'Balance:100 - 50K' },
  { id: 'lg-pay', name: 'LG-pay', range: 'Balance:100 - 50K' },
  { id: 'fast-upipay', name: 'FAST-UPIPay', range: 'Balance:100 - 50K' },
  { id: 'yaya-apppay', name: 'YaYa-APPpay', range: 'Balance:100 - 50K' }
];

const money = value => value == null ? '—' :
  '₹' + Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

const getError = error =>
  error?.response?.data?.error ||
  'Something went wrong. Please try again.';

const isValidAmount = value => {
  const text = String(value).trim();
  const number = Number(text);

  return /^\d+(\.\d{1,2})?$/.test(text) &&
    Number.isFinite(number) &&
    number >= 100 &&
    number <= 50000;
};

const styles = {
  page: {
    background: '#10102d',
    color: '#fff',
    minHeight: '100%',
    padding: '10px 9px 115px',
    boxSizing: 'border-box',
    fontFamily: 'Arial, sans-serif'
  },
  card: {
    background: '#20245d',
    borderRadius: 9,
    padding: 11,
    marginBottom: 12
  },
  input: {
    width: '100%',
    boxSizing: 'border-box',
    background: '#141735',
    color: '#fff',
    WebkitTextFillColor: '#fff',
    border: '1px solid #39457f',
    borderRadius: 8,
    padding: '13px 12px',
    fontSize: 15,
    outline: 'none'
  },
  primary: {
    border: 0,
    background: 'linear-gradient(105deg,#e53b42,#2478ef)',
    color: '#fff',
    padding: '13px 18px',
    borderRadius: 8,
    fontSize: 14,
    fontWeight: 700,
    cursor: 'pointer'
  },
  muted: {
    color: '#b9c2e5',
    fontSize: 12
  }
};

function Status({ status }) {
  const colors = {
    pending: '#facc15',
    approved: '#4ade80',
    rejected: '#fb7185'
  };

  return (
    <span style={{
      color: colors[status] || '#fff',
      fontSize: 12,
      fontWeight: 700,
      textTransform: 'capitalize'
    }}>
      {status}
    </span>
  );
}

export default function Wallet() {
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const view = params.get('view') || '';
  const origin = params.get('from');
  const from = ['account', 'withdraw'].includes(origin) ? origin : '';
  const returnTo = from === 'withdraw' ? '/account?view=Withdraw' : from ? '/account' : '/';
  const depositPath = from ? '/wallet?from=' + from : '/wallet';
  const historyPath = '/wallet?view=history&via=deposit' + (from ? '&from=' + from : '');
  const historyBack = params.get('via') === 'deposit' ? depositPath : returnTo;
  const checkout = view === 'checkout';
  const historyOnly = ['history', 'requests', 'transactions'].includes(view);

  const [amount, setAmount] = useState(
    checkout ? params.get('amount') || '100' : params.get('amount') === '1000' ? '1000' : ''
  );

  
  const [selectedMethod, setSelectedMethod] = useState(() =>
    params.get('method') === 'usdt' || view === 'trc20' ? 'usdt' :
    PAYMENT_METHODS.find(m=>m.mode==='qr' && m.id===params.get('tile'))?.id || 'upi-qr');
  const arpay = selectedMethod === 'arpay';
  const usdt = selectedMethod === 'usdt';
  const [quantity, setQuantity] = useState(params.get('usdtAmount') || '');
  const usdtPath = depositPath + (from ? '&' : '?') + 'method=usdt&usdtAmount=' + encodeURIComponent(quantity);
  const [selectedChannel, setSelectedChannel] = useState('sg-pay');
  const [method, setMethod] = useState(params.get('method') === 'app' ? 'app' : 'qr');
  const wallet = useWallet();
  const demo = useAuthStore(s=>s.user?.demo) || wallet.data?.demo;
  const balance = wallet.data?.balance;
  const setup = useRemote('/payments/settings');
  const depositHistory = useRemote('/payments/requests', 6500);
  const settings = setup.data;
  const requests = depositHistory.data?.requests || [];
  const loading = (!setup.data && !setup.error) || (!depositHistory.data && !depositHistory.error);
  const [utr, setUtr] = useState('');
  const [qr, setQr] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  function load() {
    wallet.reload();
    setup.reload();
    depositHistory.reload();
  }

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view]);

  const isDemo = Boolean(demo || settings?.demo);
  const available = !isDemo && Boolean(settings?.enabled);
  const upi = available && Boolean(settings.upi_url);
  const showChannels = isDemo || upi;
  const activeChannelObj = CHANNELS.find(c => c.id === selectedChannel) || CHANNELS[0];
  const activeMethodObj = PAYMENT_METHODS.find(m => m.id === selectedMethod) || PAYMENT_METHODS[0];
  const methodName = activeMethodObj.label;

  const upiUrl = (() => {
    if (
      !available ||
      !settings.upi_url ||
      !isValidAmount(amount)
    ) {
      return '';
    }

    return settings.upi_url +
      '&am=' +
      encodeURIComponent(Number(amount).toFixed(2));
  })();

  useEffect(() => {
    let active = true;

    if (!checkout || !upiUrl) {
      setQr('');
      return;
    }

    import('qrcode')
      .then(module =>
        module.default.toDataURL(upiUrl, {
          width: 320,
          margin: 2,
          errorCorrectionLevel: 'M'
        })
      )
      .then(image => {
        if (active) setQr(image);
      })
      .catch(() => {
        if (active) setQr('');
      });

    return () => {
      active = false;
    };
  }, [checkout, upiUrl]);

  function openCheckout() {
    setError('');

    if (!isValidAmount(amount)) {
      setError('Enter an amount between ₹100 and ₹50,000.');
      return;
    }

    if (!available) {
      setError('Payments are currently unavailable.');
      return;
    }

    const url = new URL('/wallet', window.location.origin);
    url.searchParams.set('view', 'checkout');
    if (from) url.searchParams.set('from', from);
    url.searchParams.set('method', method);
    url.searchParams.set('tile', selectedMethod);
    url.searchParams.set('channel', selectedChannel);
    url.searchParams.set('amount', Number(amount).toFixed(2));

    navigate(url.pathname + url.search);
  }

  async function submitPayment(event) {
    event.preventDefault();
    if (saving || loading || !available) return;
    setError('');
    setSuccess('');

    const reference = utr.trim().toUpperCase();

    if (!isValidAmount(amount)) {
      setError('Invalid payment amount.');
      return;
    }

    if (!/^[A-Z0-9]{6,35}$/.test(reference)) {
      setError('Enter a valid UTR / transaction reference.');
      return;
    }

    setSaving(true);

    try {
      const { data: resp } = await client.post('/payments/requests', {
        amount: Number(amount),
        utr: reference
      }, {timeout: 15000});
      wallet.reload();
      setUtr('');
      setSuccess(resp?.message || 'Payment submitted. Opening history…');

      depositHistory.reload();
      navigate(historyPath, { replace: true });
      setSaving(false);
    } catch (err) {
      setError(getError(err));
      setSaving(false);
    }
  }

  const messages = (
    <>
      {(wallet.error || setup.error || depositHistory.error) && <button type="button" role="alert" onClick={load}>
        {wallet.error || setup.error || depositHistory.error} · Retry
      </button>}
      {error && (
        <div role="alert" style={{
          ...styles.card,
          background: '#532739',
          color: '#ffb0b0'
        }}>
          {error}
        </div>
      )}

      {success && (
        <div role="status" style={{
          ...styles.card,
          background: '#164735',
          color: '#86efac'
        }}>
          {success}
        </div>
      )}
    </>
  );

  const history = (
    <section style={styles.card}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 8
      }}>
        <strong style={{ fontSize: 14 }}>
          ▤ Deposit History
        </strong>

        <button
          type="button"
          onClick={load}
          disabled={loading}
          style={{
            background: '#35418a',
            border: '1px solid #4a58a0',
            color: '#fff',
            borderRadius: 6,
            padding: '7px 10px',
            cursor: 'pointer'
          }}
        >
          Refresh
        </button>
      </div>

      {loading && !requests.length ? (
        <p style={styles.muted}>Retrieving records…</p>
      ) : requests.length === 0 ? (
        <p style={styles.muted}>No deposit records yet.</p>
      ) : (
        requests.map(item => (
          <div key={item.id} style={{
            background: '#181c48',
            borderRadius: 8,
            padding: 12,
            marginTop: 10
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 8
            }}>
              <strong>{money(item.amount)}</strong>
              <Status status={item.status} />
            </div>

            <div style={{
              ...styles.muted,
              marginTop: 8,
              lineHeight: 1.8,
              overflowWrap: 'anywhere'
            }}>
              <div>{item.usdt ? item.usdt+' USDT · TRC20' : activeChannelObj.name+' · INR'}</div>
              <div>{item.usdt ? 'TxID' : 'UTR'}: {item.utr}</div>
              <div>Order number: #{item.id}</div>
              <div>
                Submitted · {when(item.created_at)}
                {item.reviewed_at && <div>Reviewed · {when(item.reviewed_at)}</div>}
              </div>
            </div>
          </div>
        ))
      )}
    </section>
  );

  if (!isDemo && view === 'trc20') return <Trc20Page value={quantity} back={usdtPath} done={()=>{depositHistory.reload();navigate(historyPath,{replace:true});}}/>;

  if (!isDemo && checkout) {
    const closeCheckout = () => {
      if (window.opener) {
        window.close();
      } else {
        navigate(depositPath);
      }
    };

    return (
      <div style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        background: '#121126',
        color: '#fff',
        fontFamily: 'Arial, sans-serif',
        overflowY: 'auto'
      }}>
        <div style={{
          maxWidth: 400,
          minHeight: '100dvh',
          margin: '0 auto',
          background: '#121126',
          paddingBottom: 105,
          boxSizing: 'border-box'
        }}>
          <header style={{
            height: 60,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 15px',
            borderBottom: '1px solid #252443'
          }}>
            <button
              type="button"
              onClick={closeCheckout}
              style={{
                border: 0,
                background: 'transparent',
                color: '#b8c1e4',
                cursor: 'pointer'
              }}
            >
              ‹ Back
            </button>

            <strong style={{ fontSize: 17 }}>
              <Logo/>
            </strong>

            <button
              type="button"
              onClick={() => navigate(historyPath)}
              style={{
                border: 0,
                background: 'transparent',
                color: '#b8c1e4',
                cursor: 'pointer'
              }}
            >
              History
            </button>
          </header>

          <main style={{ padding: '20px 14px' }}>
            <section style={{
              background: 'linear-gradient(115deg,#35438e,#4854b3)',
              borderRadius: 13,
              padding: '22px 20px',
              marginBottom: 22
            }}>
              <div style={{
                fontSize: 10,
                letterSpacing: 1.6,
                fontWeight: 700,
                color: '#c6cfff'
              }}>
                AMOUNT TO PAY
              </div>

              <strong style={{
                display: 'block',
                fontSize: 32,
                marginTop: 12
              }}>
                {money(amount)}
              </strong>

              <div style={{
                fontSize: 11,
                color: '#d6ddff',
                marginTop: 13
              }}>
                ◈ {activeChannelObj.name} · Wallet Balance: {money(balance)}
              </div>
            </section>

            {messages}

            {loading ? (
              <p>Loading payment information...</p>
            ) : !available || !isValidAmount(amount) ? (
              <p>Payments are currently unavailable.</p>
            ) : (
              <>
                {upi && (
                  <>
                    <h3 style={{ fontSize: 13, marginBottom: 12 }}>
                      ① {methodName} · Verify the recipient and amount
                    </h3>

                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: 9,
                      marginBottom: 24
                    }}>
                      <a
                        href={upiUrl}
                        aria-current={method === 'app' ? 'true' : undefined}
                        style={{
                          background: method === 'app' ? '#3a4aab' : '#202044',
                          border: '1px solid #33345f',
                          borderRadius: 9,
                          padding: 12,
                          color: '#fff',
                          textDecoration: 'none',
                          fontSize: 12
                        }}
                      >
                        <div>Any UPI app</div>
                        <small style={{ color: '#9fa9d3' }}>
                          Open UPI payment
                        </small>
                      </a>

                      <div style={{
                        background: '#202044',
                        border: '1px solid #33345f',
                        borderRadius: 9,
                        padding: 12,
                        fontSize: 12
                      }}>
                        <button type="button" onClick={() => setMethod(method === 'app' ? 'qr' : 'app')}>
                          {method === 'app' ? 'Show QR code' : 'Use app instead'}
                        </button>
                        <small style={{ color: '#9fa9d3' }}>
                          Use the exact amount
                        </small>
                      </div>
                    </div>

                    {method === 'qr' && (
                      <>
                        <h3 style={{ fontSize: 13, marginBottom: 11 }}>
                          Payment QR
                        </h3>

                        <section style={{
                          background: '#1d1c3e',
                          border: '1px solid #303057',
                          borderRadius: 12,
                          padding: '25px 15px',
                          textAlign: 'center',
                          marginBottom: 23,
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center'
                        }}>
                          {qr ? (
                            <>
                              <img
                                src={qr}
                                alt="UPI payment QR"
                                style={{
                                  display: 'block',
                                  width: 220,
                                  maxWidth: '100%',
                                  background: '#fff',
                                  padding: 8,
                                  borderRadius: 10,
                                  boxSizing: 'border-box',
                                  margin: '0 auto'
                                }}
                              />

                              <p style={{
                                fontSize: 11,
                                color: '#b7bfe2',
                                lineHeight: 1.7,
                                marginTop: 15
                              }}>
                                Open your UPI app and scan this code.
                                <br />
                                Check the recipient before confirming payment.
                              </p>

                              <a
                                href={qr}
                                download="club-qr.png"
                                style={{
                                  color: '#b6c5ff',
                                  fontSize: 12,
                                  textDecoration: 'none'
                                }}
                              >
                                ↓ Save QR code
                              </a>
                            </>
                          ) : (
                            <p>QR unavailable.</p>
                          )}
                        </section>
                      </>
                    )}
                  </>
                )}

                <h3 style={{ fontSize: 13, marginBottom: 13 }}>
                  {upi ? '② ' : ''}Confirm your payment
                </h3>

                <form id="club-form" onSubmit={submitPayment}>
                  <label
                    htmlFor="payment-utr"
                    style={{
                      fontSize: 12,
                      display: 'block',
                      marginBottom: 8
                    }}
                  >
                    UTR / transaction reference
                  </label>

                  <input
                    id="payment-utr"
                    type="text"
                    value={utr}
                    maxLength={35}
                    placeholder="Enter transaction UTR"
                    onChange={e =>
                      setUtr(e.target.value.toUpperCase())
                    }
                    style={{
                      ...styles.input,
                      background: '#17162f',
                      border: '1px solid #414169'
                    }}
                    required
                  />

                  <p style={{
                    fontSize: 11,
                    color: '#aab4dc',
                    lineHeight: 1.6
                  }}>
                    Submit only after paying. Verification is required.
                  </p>
                </form>
              </>
            )}
          </main>
        </div>

        <footer style={{
          position: 'fixed',
          bottom: 0,
          left: '50%',
          transform: 'translateX(-50%)',
          width: '100%',
          maxWidth: 400,
          boxSizing: 'border-box',
          background: '#1b1a37',
          borderTop: '1px solid #323154',
          padding: '11px 14px',
          display: 'flex',
          gap: 10,
          zIndex: 100000
        }}>
          <button
            type="button"
            onClick={closeCheckout}
            style={{
              background: '#24233f',
              color: '#fff',
              border: '1px solid #414063',
              borderRadius: 8,
              padding: '13px 17px',
              cursor: 'pointer'
            }}
          >
            Cancel
          </button>

          <button
            type="submit"
            form="club-form"
            disabled={saving || loading || !available || !isValidAmount(amount)}
            style={{
              flex: 1,
              background: '#657be5',
              color: '#fff',
              border: 0,
              borderRadius: 8,
              fontWeight: 700,
              cursor: 'pointer',
              opacity: saving || loading || !available || !isValidAmount(amount)
                ? 0.5
                : 1
            }}
          >
            {saving ? 'Submitting...' : 'Submit payment →'}
          </button>
        </footer>
      </div>
    );
  }

  if (historyOnly) {
    return (
      <MemberPage title="Deposit History" backTo={historyBack}>
        <div style={styles.page}>
          {messages}
          {history}

          <button
            type="button"
            onClick={() => navigate(depositPath)}
            style={{
              ...styles.primary,
              width: '100%'
            }}
          >
            Back to Deposit
          </button>
        </div>
      </MemberPage>
    );
  }

  const canContinue = upi && !loading && isValidAmount(amount);

  return (
    <MemberPage>
      <div className="wallet-deposit">
        <header>
          <button type="button" onClick={() => navigate(returnTo, { replace: true })} aria-label={from ? 'Back to Account' : 'Back to Home'}>‹</button>
          <h1>Deposit</h1>
          <button type="button" onClick={() => navigate(historyPath)}>Deposit history</button>
        </header>

        <section className="wallet-hero-card">
          <div className="wallet-hero-top">
            <span className="wallet-hero-label"><WalletSymbol name="amount"/> Balance{isDemo && " (Demo)"}</span>
          </div>
          <div className="wallet-hero-amount">
            <strong>{money(balance)}</strong>
            <button
              type="button"
              onClick={load}
              disabled={loading}
              aria-label="Refresh wallet balance"
              className="wallet-hero-refresh"
            >
              ⟳
            </button>
          </div>
          <div className="wallet-hero-dots" aria-hidden="true">
            <span>****</span>
            <span>****</span>
          </div>
        </section>

        
        <div className="wallet-method-grid" role="group" aria-label="Payment method">
          {PAYMENT_METHODS.map(item => {
            const active = selectedMethod === item.id;
            return (
              <button
                type="button"
                key={item.id}
                aria-pressed={active}
                aria-label={item.label}
                title={item.id==='usdt'?'TRC20':item.preview?'Preview only':!upi&&!isDemo?'Unavailable':item.mode==='qr'?undefined:item.label}
                data-method={item.id}
                className={`wallet-method-tile ${item.mode === "qr" ? "wallet-scan" : ""} ${active ? 'is-active' : ''}`}
                onClick={() => {
                  if(item.id === "usdt") return setSelectedMethod(item.id);
                  if(item.preview) return setSelectedMethod(item.id);
                  setSelectedMethod(item.id);
                  setMethod(item.mode);
                }}
              >
                {(item.id === 'usdt' || item.preview) && (
                  <span className="wallet-method-badge"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 13h8v9H4zm10 0h8l-1 9h-7zM2 7h9v5H2zm11 0h9v5h-9zM11 7C1 8 5-4 12 5c7-9 11 3 1 2l-1-1z"/></svg>+2%</span>
                )}
                <MethodIcon id={item.id}/>
                <small>{item.label}</small>
              </button>
            );
          })}
        </div>

        {arpay ? <ArWalletInfo/> : usdt ? <UsdtForm value={quantity} change={setQuantity}/> : <>
        <section className="wallet-block">
          <h2><WalletSymbol name="channel"/> Select channel</h2>
          {showChannels ? (
            <div className="wallet-channel-grid">
              {CHANNELS.map(ch => {
                const active = selectedChannel === ch.id;
                return (
                  <button
                    type="button"
                    key={ch.id}
                    aria-pressed={active}
                    className={`wallet-channel-card ${active ? 'is-active' : ''}`}
                    onClick={() => setSelectedChannel(ch.id)}
                  >
                    <strong>{ch.name}</strong>
                    <span>{ch.range}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div role="status">
              <p>{loading ? 'Checking availability…' : setup.error ? 'Could not load payment settings.' :
                methodName+' · '+(settings?.message || 'UPI is currently unavailable.')}</p>
              {!loading && <button type="button" onClick={load}>Check again</button>}
            </div>
          )}
        </section>

        <section className="wallet-block">
          <h2 className="amount-title"><WalletSymbol name="amount"/> Deposit amount</h2>
          <div className="wallet-presets">
            {AMOUNTS.map(v => (
              <button
                type="button"
                key={v}
                aria-pressed={Number(amount) === v}
                onClick={() => { setAmount(String(v)); setError(''); }}
              >
                <span>₹</span>{v >= 1000 ? v / 1000 + 'K' : v}
              </button>
            ))}
          </div>
          <div className="wallet-amount">
            ₹
            <input
              aria-label="Deposit amount"
              inputMode="decimal"
              placeholder="₹100.00 – ₹50,000.00"
              value={amount}
              onChange={e => { setAmount(e.target.value); setError(''); }}
            />
            <button type="button" disabled={!amount} aria-label="Clear amount" onClick={() => setAmount('')}>×</button>
          </div>
          {amount && !isValidAmount(amount) && (
            <p role="alert">Enter ₹100 to ₹50,000 with up to two decimals.</p>
          )}
        </section>

        <section className="wallet-block">
          <h2><WalletSymbol name="book"/> Recharge instructions</h2>
          <ul>
            <li>If the transfer time is up, please fill out the deposit form again.</li>
            <li>The transfer amount must match the order you created, otherwise the money cannot be credited successfully.</li>
            <li>If you transfer the wrong amount, our company will not be responsible for the lost amount!</li>
            <li>Note: do not cancel the deposit order after the money has been transferred.</li>
          </ul>
        </section>

        </>}
        {!arpay && <>{messages}
        <section className="wallet-recent">
          <h2><WalletSymbol name="history"/> Deposit history</h2>
          {requests.length === 0 && <p>{loading ? 'Retrieving records?' : 'No deposit records yet.'}</p>}
          {requests.map(item => (
            <button key={item.id} type="button" onClick={() => navigate(historyPath)}>
              <span><b>Deposit</b>{item.status === 'approved' ? <span style={{color:'#10d574'}}>Complete</span> : <Status status={item.status}/>} &rsaquo;</span>
              <span>Order amount <em>{money(item.amount)}</em></span>
              <span>Order number <small>#{item.id}</small></span>
              <span>Submitted <small>{when(item.created_at)}</small></span>
            </button>
          ))}
          {isDemo && <>
            <p>Demo coins have no cash value. Deposits and withdrawals are disabled.</p>
            <button type="button" onClick={()=>navigate('/account?view=Transaction history')}>Transaction history</button>
            <button type="button" onClick={()=>navigate('/account?view=Game history')}>Game history</button>
          </>}
        </section></>}

        <footer>
          <div>
            Recharge Method:
            <b>{usdt ? "USDT · TRC20" : methodName}</b>
          </div>
          <button type="button" onClick={usdt ? () => navigate(usdtPath + '&view=trc20') : openCheckout}
            disabled={arpay || isDemo || (usdt ? !validUsdt(quantity) : !canContinue)}>Deposit</button>
        </footer>
      </div>
    </MemberPage>
  );
}
