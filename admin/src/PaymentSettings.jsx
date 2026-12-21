
import { useEffect, useState } from 'react';
import { api } from './api.js';

const initial = {
  upi_id: '',
  upi_name: '',
  bank_name: '',
  account_holder: '',
  account_number: '',
  ifsc_code: '',
  is_enabled: false,
};

const fields = [
  ['upi_id', 'UPI ID', 'example@upi', 'upi'],
  ['upi_name', 'UPI Account Name', 'Account name', 'name'],
  ['bank_name', 'Bank Name', 'Bank name', 'bank'],
  ['account_holder', 'Account Holder', 'Full name', 'user'],
  ['account_number', 'Account Number', 'Account number', 'hash'],
  ['ifsc_code', 'IFSC Code', 'IFSC code', 'code'],
];

const icons = {
  wallet: '💳',
  bank: '🏦',
  crypto: '₮',
  qr: '▦',
  shield: '🛡️',
  check: '✓',
  refresh: '↻',
  lock: '🔒',
};

const css = `
.ps-modern {
  --ps-bg: #111e36;
  --ps-border: rgba(136,161,220,.18);
  --ps-text: #eef3ff;
  --ps-muted: #91a4c8;
  color: var(--ps-text);
  width: 100%;
  min-width: 0;
  font-family: Inter, system-ui, sans-serif;
}
.ps-modern * { box-sizing: border-box; }
.ps-modern button, .ps-modern input {
  font: inherit;
}
.ps-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
  margin-bottom: 22px;
}
.ps-kicker {
  color: #aaa2ff;
  letter-spacing: 1.8px;
  font-size: 11px;
  font-weight: 800;
  margin-bottom: 8px;
}
.ps-title {
  margin: 0;
  font-size: clamp(23px, 3vw, 30px);
  font-weight: 800;
  letter-spacing: -.7px;
  color: #f7f9ff;
}
.ps-subtitle {
  color: var(--ps-muted);
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.7;
}
.ps-badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 12px;
  border: 1px solid #40cf9c50;
  background: #36c99716;
  border-radius: 25px;
  color: #74e9bf;
  font-size: 11px;
  font-weight: 700;
}
.ps-badge.off {
  border-color: #f7ae5350;
  color: #ffca83;
  background: #e99a3914;
}
.ps-stats {
  display: grid;
  grid-template-columns: repeat(3,minmax(0,1fr));
  gap: 14px;
  margin-bottom: 22px;
}
.ps-stat {
  padding: 20px;
  border-radius: 17px;
  border: 1px solid var(--ps-border);
  background: linear-gradient(135deg,#192c4e,#111e36);
  display: flex;
  align-items: center;
  gap: 15px;
  min-width: 0;
}
.ps-stat-icon {
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 14px;
  background: #7776ff20;
  color: #b9b3ff;
  border: 1px solid #8885ff30;
  font-size: 22px;
  font-weight: 800;
}
.ps-stat-label {
  color: #93a5c7;
  font-size: 11px;
  margin-bottom: 7px;
}
.ps-stat-value {
  font-size: 16px;
  font-weight: 800;
  color: #fff;
  overflow-wrap: anywhere;
}
.ps-stat-foot {
  color: #8195b9;
  font-size: 10px;
  margin-top: 5px;
}
.ps-grid {
  display: grid;
  grid-template-columns: minmax(0,1.35fr) minmax(300px,.85fr);
  gap: 17px;
  align-items: start;
}
.ps-stack {
  display: flex;
  flex-direction: column;
  gap: 17px;
  min-width: 0;
}
.ps-card {
  min-width: 0;
  border: 1px solid var(--ps-border);
  background: linear-gradient(145deg,#192b4a,#111d34);
  border-radius: 19px;
  padding: 22px;
  box-shadow: 0 12px 36px #040b191a;
}
.ps-card-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;
}
.ps-card-icon {
  width: 43px;
  height: 43px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 13px;
  background: linear-gradient(135deg,#5a6be933,#9567f32b);
  border: 1px solid #8888f53a;
  color: #c5b7ff;
  font-size: 22px;
  font-weight: 800;
}
.ps-card-heading {
  flex: 1;
  min-width: 0;
}
.ps-card-heading h3 {
  margin: 0;
  color: #f0f4ff;
  font-size: 16px;
  font-weight: 750;
}
.ps-card-heading p {
  margin: 5px 0 0;
  color: #91a4c6;
  font-size: 11px;
  line-height: 1.6;
}
.ps-fields {
  display: grid;
  grid-template-columns: repeat(2,minmax(0,1fr));
  gap: 16px;
}
.ps-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.ps-field.full {
  grid-column: 1 / -1;
}
.ps-field label {
  font-size: 12px;
  font-weight: 650;
  color: #c4d0ea;
}
.ps-input {
  display: block;
  width: 100%;
  min-width: 0;
  height: 46px;
  padding: 0 13px;
  color: #eef4ff;
  background: #0b1931;
  border: 1px solid #40547e;
  border-radius: 11px;
  outline: none;
  font-size: 13px;
  transition: .2s;
  color-scheme: dark;
}
.ps-input::placeholder {
  color: #7184a9;
}
.ps-input:focus {
  border-color: #9387ff;
  box-shadow: 0 0 0 3px #887aff1c;
}
.ps-input:disabled {
  opacity: .7;
  cursor: not-allowed;
}
.ps-hint {
  font-size: 11px;
  line-height: 1.7;
  color: #879bc1;
  margin: 11px 0 0;
}
.ps-button {
  min-height: 43px;
  border: 1px solid transparent;
  border-radius: 11px;
  padding: 11px 18px;
  background: linear-gradient(110deg,#5075ef,#855eea);
  color: white;
  font-size: 12px;
  font-weight: 750;
  cursor: pointer;
  transition: .2s;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
.ps-button:hover:not(:disabled) {
  filter: brightness(1.12);
  transform: translateY(-1px);
}
.ps-button:disabled {
  opacity: .5;
  cursor: not-allowed;
}
.ps-button.secondary {
  background: #26395e;
  border-color: #53658f;
}
.ps-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 20px;
}
.ps-divider {
  height: 1px;
  background: #a4b8e51c;
  margin: 20px 0;
}
.ps-rate {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 13px;
  margin-bottom: 18px;
  background: #7772ef12;
  border: 1px solid #7772ef33;
  border-radius: 11px;
}
.ps-rate span {
  font-size: 12px;
  color: #a8b7d9;
}
.ps-rate strong {
  font-size: 13px;
  color: #d6d1ff;
}
.ps-switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px;
  background: #0d1b33;
  border: 1px solid #52638a50;
  border-radius: 12px;
  margin-top: 18px;
}
.ps-switch-row strong {
  display: block;
  color: #ecf1ff;
  font-size: 12px;
  margin-bottom: 5px;
}
.ps-switch-row small {
  display: block;
  color: #8c9fc2;
  font-size: 11px;
  line-height: 1.5;
}
.ps-switch {
  position: relative;
  display: inline-flex;
  width: 45px;
  height: 25px;
  flex-shrink: 0;
  cursor: pointer;
}
.ps-switch input {
  position: absolute;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}
.ps-switch span {
  width: 45px;
  height: 25px;
  border-radius: 20px;
  background: #445574;
  transition: .2s;
}
.ps-switch span::before {
  content: '';
  position: absolute;
  top: 4px;
  left: 4px;
  width: 17px;
  height: 17px;
  background: white;
  border-radius: 50%;
  transition: .2s;
}
.ps-switch input:checked + span {
  background: linear-gradient(100deg,#4e77ef,#8b62ef);
}
.ps-switch input:checked + span::before {
  transform: translateX(20px);
}
.ps-switch input:focus-visible + span {
  outline: 3px solid #a8a0ff;
  outline-offset: 3px;
}
.ps-switch input:disabled + span {
  opacity: .45;
  cursor: not-allowed;
}
.ps-qr-box {
  display: grid;
  place-items: center;
  padding: 20px;
  border: 1px solid #586b9a44;
  background: #0c1930;
  border-radius: 14px;
  min-height: 230px;
}
.ps-qr-inner {
  width: min(100%,245px);
  background: white;
  color: #111827;
  border-radius: 13px;
  padding: 14px;
  text-align: center;
}
.ps-qr-inner img {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 1;
  object-fit: contain;
}
.ps-qr-inner strong {
  font-size: 12px;
  display: block;
  margin-bottom: 9px;
}
.ps-qr-empty {
  text-align: center;
  color: #91a6c9;
  font-size: 12px;
  line-height: 1.8;
}
.ps-qr-empty div {
  font-size: 48px;
  color: #8c82f5;
  margin-bottom: 10px;
}
.ps-upi {
  text-align: center;
  font-size: 12px;
  font-weight: 700;
  color: #d8e1ff;
  margin-top: 15px;
  overflow-wrap: anywhere;
}
.ps-link {
  display: block;
  margin-top: 12px;
  text-align: center;
  color: #a5adff;
  font-size: 12px;
  font-weight: 650;
  text-decoration: none;
}
.ps-link:hover { text-decoration: underline; }
.ps-info {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 13px;
  border: 1px solid #5e79a54a;
  background: #5772b01c;
  color: #afc2e4;
  border-radius: 11px;
  font-size: 11px;
  line-height: 1.7;
  margin-top: 16px;
}
.ps-message {
  border: 1px solid #44d6a05a;
  background: #37bc8b19;
  color: #a1f2d1;
  border-radius: 11px;
  padding: 13px;
  margin: 0 0 18px;
  font-size: 12px;
}
.ps-message.error {
  color: #ffc1cd;
  border-color: #ef6a8555;
  background: #d9446020;
}
.ps-loading {
  text-align: center;
  color: #b0bfde;
  padding: 35px;
}
.ps-readonly {
  background: #5d76bb20;
  border: 1px solid #6b85c44b;
  color: #c2d0ef;
  padding: 13px;
  border-radius: 11px;
  font-size: 12px;
  margin-bottom: 20px;
}
@media(max-width:1050px) {
  .ps-grid { grid-template-columns: 1fr; }
}
@media(max-width:700px) {
  .ps-stats { grid-template-columns: 1fr; gap: 9px; }
  .ps-stat { padding: 14px; }
  .ps-card { padding: 16px; }
  .ps-fields { grid-template-columns: 1fr; }
  .ps-field.full { grid-column: auto; }
  .ps-title { font-size: 23px; }
}
@media(prefers-reduced-motion:reduce) {
  .ps-button,.ps-input,.ps-switch span {
    transition: none;
  }
}
`;

function UsdtSettings({ readOnly, onAddressChange }) {
  const [address, setAddress] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    api('/trc20')
      .then(data => {
        if (!active) return;
        const value = data.address || '';
        setAddress(value);
        onAddressChange?.(value);
      })
      .catch(err => {
        if (active) setError(err.message);
      });

    return () => { active = false; };
  }, []);

  async function save(e) {
    e.preventDefault();
    if (readOnly || busy || address === null) return;

    setBusy(true);
    setMessage('');
    setError('');

    try {
      const value = address.trim();

      await api('/trc20', {
        method: 'PUT',
        body: JSON.stringify({ address: value })
      });

      setAddress(value);
      onAddressChange?.(value);
      setMessage('USDT receiving address saved successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ps-card">
      <div className="ps-card-header">
        <div className="ps-card-icon">
          {icons.crypto}
        </div>
        <div className="ps-card-heading">
          <h3>USDT · TRC20 Deposits</h3>
          <p>Manage your crypto receiving address</p>
        </div>
        <span className={
          'ps-badge ' + (!address ? 'off' : '')
        }>
          {address ? '● Configured' : '● Not Set'}
        </span>
      </div>

      <div className="ps-rate">
        <span>USDT Conversion Rate</span>
        <strong>1 USDT = ₹92.10</strong>
      </div>

      <form onSubmit={save}>
        <div className="ps-field">
          <label htmlFor="ps-usdt-address">
            TRC20 Receiving Address
          </label>
          <input
            id="ps-usdt-address"
            className="ps-input"
            value={readOnly ? '' : address ?? ''}
            placeholder={
              readOnly
                ? 'Hidden in viewer mode'
                : 'Enter TRC20 wallet address'
            }
            maxLength={34}
            autoComplete="off"
            disabled={
              readOnly || busy || address === null
            }
            onChange={e => {
              setAddress(e.target.value);
              setMessage('');
            }}
          />
        </div>

        <p className="ps-hint">
          Verify the network and wallet address before
          saving. Clear the address to disable USDT
          deposits.
        </p>

        {error && (
          <p className="ps-message error" role="alert">
            {error}
          </p>
        )}

        {message && (
          <p className="ps-message" role="status">
            {message}
          </p>
        )}

        <div className="ps-actions">
          <button
            type="submit"
            className="ps-button"
            disabled={
              readOnly || busy || address === null
            }
          >
            {busy ? 'Saving…' : '✓ Save USDT Address'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function PaymentSettings({ readOnly = false }) {
  const [form, setForm] = useState(initial);
  const [qr, setQr] = useState('');
  const [upiUrl, setUpiUrl] = useState('');
  const [usdtAddress, setUsdtAddress] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function load() {
    setLoading(true);
    setError('');

    try {
      const result = await api('/payment-settings');
      const settings = result.settings || {};

      setForm({
        ...initial,
        ...Object.fromEntries(
          Object.keys(initial)
            .filter(key => key !== 'is_enabled')
            .map(key => [key, settings[key] || ''])
        ),
        is_enabled: Boolean(settings.is_enabled)
      });

      setQr(settings.qr_code || '');
      setUpiUrl(settings.upi_url || '');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function save(e) {
    e.preventDefault();
    if (readOnly || saving) return;

    setSaving(true);
    setError('');
    setMessage('');

    try {
      await api('/payment-settings', {
        method: 'PUT',
        body: JSON.stringify(form)
      });

      await load();
      setMessage('Payment settings saved successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const changeField = (key, value) => {
    setForm(prev => ({
      ...prev,
      [key]: value
    }));
  };

  return (
    <section className="ps-modern">
      <style>{css}</style>

      <div className="ps-header">
        <div>
          <div className="ps-kicker">
            KHELV CLUB · PAYMENT CONTROL
          </div>
          <h1 className="ps-title">
            Verification Settings
          </h1>
          <p className="ps-subtitle">
            Manage payment methods, bank details,
            receiving addresses and UPI QR codes.
          </p>
        </div>

        <span className={
          'ps-badge ' + (
            form.is_enabled ? '' : 'off'
          )
        }>
          {form.is_enabled
            ? '● Manual Payments Enabled'
            : '● Manual Payments Disabled'}
        </span>
      </div>

      {readOnly && (
        <div className="ps-readonly">
          👁️ Viewer Mode — You can view payment
          configuration status, but sensitive details
          and editing controls are restricted.
        </div>
      )}

      <div className="ps-stats">
        <div className="ps-stat">
          <div className="ps-stat-icon">
            {icons.wallet}
          </div>
          <div>
            <div className="ps-stat-label">
              UPI Payments
            </div>
            <div className="ps-stat-value">
              {form.upi_id ? 'Configured' : 'Not Set'}
            </div>
            <div className="ps-stat-foot">
              Payment receiving account
            </div>
          </div>
        </div>

        <div className="ps-stat">
          <div className="ps-stat-icon">
            {icons.bank}
          </div>
          <div>
            <div className="ps-stat-label">
              Bank Account
            </div>
            <div className="ps-stat-value">
              {form.account_number
                ? 'Configured'
                : 'Not Set'}
            </div>
            <div className="ps-stat-foot">
              Bank transfer details
            </div>
          </div>
        </div>

        <div className="ps-stat">
          <div className="ps-stat-icon">
            {icons.crypto}
          </div>
          <div>
            <div className="ps-stat-label">
              USDT TRC20
            </div>
            <div className="ps-stat-value">
              {usdtAddress
                ? 'Configured'
                : 'Not Set'}
            </div>
            <div className="ps-stat-foot">
              Crypto receiving address
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="ps-message error" role="alert">
          {error}
        </div>
      )}

      {message && (
        <div className="ps-message" role="status">
          ✓ {message}
        </div>
      )}

      <div className="ps-grid">
        <div className="ps-stack">
          <UsdtSettings
            readOnly={readOnly}
            onAddressChange={setUsdtAddress}
          />

          <div className="ps-card">
            <div className="ps-card-header">
              <div className="ps-card-icon">
                {icons.wallet}
              </div>
              <div className="ps-card-heading">
                <h3>UPI Payment Details</h3>
                <p>
                  Configure your UPI receiving account
                </p>
              </div>
            </div>

            {loading ? (
              <div className="ps-loading">
                Loading payment settings…
              </div>
            ) : (
              <form id="ps-payment-form" onSubmit={save}>
                <fieldset
                  disabled={readOnly || saving}
                  style={{
                    border: 0,
                    padding: 0,
                    margin: 0,
                    minWidth: 0
                  }}
                >
                  <div className="ps-fields">
                    {fields.slice(0, 2).map(
                      ([key, label, placeholder]) => (
                        <div className="ps-field" key={key}>
                          <label htmlFor={'ps-' + key}>
                            {label}
                          </label>
                          <input
                            id={'ps-' + key}
                            className="ps-input"
                            value={
                              readOnly
                                ? ''
                                : form[key]
                            }
                            placeholder={
                              readOnly
                                ? 'Hidden in viewer mode'
                                : placeholder
                            }
                            maxLength={150}
                            onChange={e =>
                              changeField(key, e.target.value)
                            }
                          />
                        </div>
                      )
                    )}
                  </div>

                  <div className="ps-divider" />

                  <div className="ps-card-header">
                    <div className="ps-card-icon">
                      {icons.bank}
                    </div>
                    <div className="ps-card-heading">
                      <h3>Bank Account Details</h3>
                      <p>
                        Bank transfer receiving information
                      </p>
                    </div>
                  </div>

                  <div className="ps-fields">
                    {fields.slice(2).map(
                      ([key, label, placeholder]) => (
                        <div className="ps-field" key={key}>
                          <label htmlFor={'ps-' + key}>
                            {label}
                          </label>
                          <input
                            id={'ps-' + key}
                            className="ps-input"
                            value={
                              readOnly
                                ? ''
                                : form[key]
                            }
                            placeholder={
                              readOnly
                                ? 'Hidden in viewer mode'
                                : placeholder
                            }
                            maxLength={
                              key === 'ifsc_code'
                                ? 20
                                : key === 'account_number'
                                  ? 50
                                  : 150
                            }
                            onChange={e =>
                              changeField(key, e.target.value)
                            }
                          />
                        </div>
                      )
                    )}
                  </div>

                  <label className="ps-switch-row">
                    <div>
                      <strong>
                        Enable Manual Payment Details
                      </strong>
                      <small>
                        Allow members to see the
                        configured payment details.
                      </small>
                    </div>

                    <span className="ps-switch">
                      <input
                        type="checkbox"
                        checked={form.is_enabled}
                        onChange={e =>
                          changeField(
                            'is_enabled',
                            e.target.checked
                          )
                        }
                        aria-label="Enable manual payments"
                      />
                      <span />
                    </span>
                  </label>

                  <div className="ps-actions">
                    <button
                      type="submit"
                      className="ps-button"
                      disabled={saving || readOnly}
                    >
                      {saving
                        ? 'Saving Settings…'
                        : '✓ Save Payment Settings'}
                    </button>

                    <button
                      type="button"
                      className="ps-button secondary"
                      disabled={saving}
                      onClick={load}
                    >
                      ↻ Refresh
                    </button>
                  </div>
                </fieldset>
              </form>
            )}
          </div>
        </div>

        <div className="ps-stack">
          <div className="ps-card">
            <div className="ps-card-header">
              <div className="ps-card-icon">
                {icons.qr}
              </div>
              <div className="ps-card-heading">
                <h3>UPI QR Preview</h3>
                <p>
                  Automatically generated payment QR
                </p>
              </div>
            </div>

            <div className="ps-qr-box">
              {!readOnly && qr ? (
                <div className="ps-qr-inner">
                  <strong>Scan to Pay</strong>
                  <img
                    src={qr}
                    alt="UPI Payment QR Code"
                  />
                </div>
              ) : (
                <div className="ps-qr-empty">
                  <div>{icons.qr}</div>
                  {readOnly
                    ? 'QR preview is hidden in viewer mode.'
                    : 'No QR code available. Configure your UPI details and save.'}
                </div>
              )}
            </div>

            {!readOnly && form.upi_id && (
              <div className="ps-upi">
                {form.upi_id}
              </div>
            )}

            {!readOnly && upiUrl && (
              <a
                href={upiUrl}
                className="ps-link"
              >
                Open UPI App ↗
              </a>
            )}

            <div className="ps-info">
              <span>🛡️</span>
              <span>
                Always verify your payment details
                before sharing the QR code with members.
              </span>
            </div>
          </div>

          <div className="ps-card">
            <div className="ps-card-header">
              <div className="ps-card-icon">
                {icons.shield}
              </div>
              <div className="ps-card-heading">
                <h3>Payment Security</h3>
                <p>
                  Configuration and access information
                </p>
              </div>
            </div>

            <div className="ps-info">
              <span>✓</span>
              <span>
                Payment settings are saved through
                the existing admin API.
              </span>
            </div>

            <div className="ps-info">
              <span>🔒</span>
              <span>
                Viewer accounts cannot submit
                changes from this page.
              </span>
            </div>

            <div className="ps-info">
              <span>ℹ️</span>
              <span>
                Saving payment settings does not
                approve deposits or confirm receipt
                of funds.
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
