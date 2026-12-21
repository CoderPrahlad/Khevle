
import useAuthStore from '../store/authStore';
import { useRemote } from './Member';

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const formatINR = value => inr.format(value);

export function usePaymentTotal() {
  const signed = useAuthStore(
    state => Boolean(state.accessToken)
  );

  const state = useRemote(
    signed ? '/payments/summary' : null,
    15000
  );

  const summary = state.data;
  const amount = summary?.verified_total;

  const valid =
    summary != null &&
    summary.currency === 'INR' &&
    typeof amount === 'number' &&
    Number.isFinite(amount) &&
    amount >= 0;

  const invalid = summary != null && !valid;

  const formatted = invalid
    ? '—'
    : !summary
      ? '…'
      : formatINR(amount);

  return {
    ...state,
    error: state.error || (
      invalid ? 'Invalid payment summary received.' : null
    ),
    formatted,
    amount: valid ? amount : null,
    currency: 'INR'
  };
}

export function PaymentTotal({
  state,
  compact = false
}) {
  const hasError = Boolean(state?.error);
  const formatted = state?.formatted || '…';

  const label =
    'Total approved payment records. ' +
    'This is not an available wallet or game balance.';

  if (
    hasError &&
    (!state?.data || formatted === '—')
  ) {
    return (
      <button
        type="button"
        title="Retry loading approved payments"
        onClick={() => state?.reload?.()}
      >
        Retry
      </button>
    );
  }

  const display = compact
    ? formatted.replace(/^₹/, '')
    : formatted;

  const description = [
    hasError
      ? 'Last loaded total. Refresh failed.'
      : '',
    label,
    formatted
  ].filter(Boolean).join(' ');

  return (
    <strong
      className={compact ? 'kh-amount' : ''}
      title={description}
      aria-label={description}
      aria-live="polite"
    >
      {display}

      {hasError && (
        <sup aria-hidden="true"> *</sup>
      )}
    </strong>
  );
}
