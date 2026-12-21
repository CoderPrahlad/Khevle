// A deployment can name a provider only after legal, security and provider review.
// The real-money flag alone does not authorize a provider or prove a transaction.
function providerPolicy() {
  if (process.env.NODE_ENV === 'test' && process.env.REAL_MONEY_ENABLED === 'false') {
    return { mode: 'sandbox', code: 'sandbox' };
  }
  const code = process.env.APPROVED_LIVE_PAYMENT_PROVIDER?.trim();
  if (process.env.NODE_ENV === 'production' && process.env.REAL_MONEY_ENABLED === 'true' && code && code.toLowerCase() !== 'sandbox') {
    return { mode: 'live', code };
  }
  return null;
}

async function productionReady(db) {
  if (process.env.NODE_ENV !== 'production') return true;
  const policy = providerPolicy();
  if (!policy) return false;
  const [[provider]] = await db.query(
    "SELECT 1 FROM payment_providers WHERE code=? AND mode='live' AND status='active' AND LENGTH(credentials_enc)>0 AND LENGTH(webhook_secret_enc)>0",
    [policy.code]
  );
  return Boolean(provider);
}

module.exports = { providerPolicy, productionReady };
