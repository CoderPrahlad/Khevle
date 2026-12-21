// Usage: node scripts/add_demo_coins.js <mobile> <amount>   (sirf testing ke liye)
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const pool = require('../config/db');
const { applyTransaction } = require('../services/ledger');

(async () => {
  const [mobile, amount] = process.argv.slice(2);
  try {
    if (process.env.REAL_MONEY_ENABLED === 'true') throw new Error('Sirf demo mode mein chalega');
    const [[user]] = await pool.query('SELECT id FROM users WHERE mobile = ?', [mobile || '']);
    if (!user) throw new Error('User nahi mila');
    const r = await applyTransaction({
      userId: user.id, direction: 'credit', type: 'adjustment', amount,
      idempotencyKey: `demo-${require('crypto').randomUUID()}`, note: 'Demo coins',
    });
    console.log('Done. Naya balance:', r.balanceAfter);
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();