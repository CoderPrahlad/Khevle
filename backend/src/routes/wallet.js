
const express = require('express');
const pool = require('../../config/db');
const { requireAuth } = require('../middleware/auth');
const accountHistory = require('./accountHistory');

const router = express.Router();

const safe = fn => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

router.use(requireAuth);

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

async function requireActiveUser(req, res) {
  const userId = req.user.sub;

  const [[user]] = await pool.query(
    `SELECT id
     FROM users
     WHERE id = ?
       AND status = 'active'
     LIMIT 1`,
    [userId]
  );

  if (!user) {
    res.status(403).json({
      error: 'Account is not active.'
    });
    return false;
  }

  return true;
}

// Existing Game Credits balance endpoint
router.get('/', safe(async (req, res) => {
  if (!(await requireActiveUser(req, res))) return;

  const userId = req.user.sub;

  await pool.query(
    `INSERT INTO game_credit_wallets
       (user_id, balance)
     VALUES (?, 0)
     ON DUPLICATE KEY UPDATE
       user_id = user_id`,
    [userId]
  );

  const [[wallet]] = await pool.query(
    `SELECT balance, updated_at
     FROM game_credit_wallets
     WHERE user_id = ?
     LIMIT 1`,
    [userId]
  );

  res.json({
    balance: Number(wallet.balance),
    unit: 'GAME_CREDITS',
    withdrawable: false,
    updated_at: wallet.updated_at
  });
}));

// Existing Game Credits transaction history
router.get('/history', safe(async (req, res) => {
  if (!(await requireActiveUser(req, res))) return;

  const [transactions] = await pool.query(
    `SELECT
       id,
       amount,
       transaction_type,
       reference,
       created_at
     FROM game_credit_transactions
     WHERE user_id = ?
     ORDER BY id DESC
     LIMIT 100`,
    [req.user.sub]
  );

  res.json({
    transactions: transactions.map(row => ({
      ...row,
      amount: Number(row.amount)
    })),
    unit: 'GAME_CREDITS',
    withdrawable: false
  });
}));

// Read-only real INR wallet information.
// Does not transfer funds or change balances.
router.get('/inr', safe(async (req, res) => {
  if (!(await requireActiveUser(req, res))) return;

  const [[wallet]] = await pool.query(
    `SELECT
       balance,
       bonus_balance,
       updated_at
     FROM wallets
     WHERE user_id = ?
     LIMIT 1`,
    [req.user.sub]
  );

  if (!wallet) {
    return res.status(404).json({
      error: 'INR wallet record not found.',
      code: 'INR_WALLET_NOT_FOUND'
    });
  }

  res.json({
    balance: Number(req.user.viewer ? wallet.bonus_balance : wallet.balance),
    bonus_balance: req.user.viewer ? 0 : Number(wallet.bonus_balance),
    demo: req.user.viewer,
    withdrawable: req.user.viewer ? false : undefined,
    currency: req.user.viewer ? 'DEMO' : 'INR',
    source: 'wallets',
    updated_at: wallet.updated_at,
    note: req.user.viewer ? 'Demo coins only. No cash value.' : 'Ledger balance only. Payment records are separate.'
  });
}));

router.get('/bets', safe(accountHistory.bets));

// Read-only INR wallet ledger history
router.get('/inr/history', safe(async (req, res) => {
  if (!(await requireActiveUser(req, res))) return;
  if (Object.keys(req.query).length) return accountHistory.transactions(req, res);

  const [transactions] = await pool.query(
    `SELECT
       txn_id,
       bucket,
       direction,
       type,
       amount,
       balance_after,
       note,
       created_at
     FROM wallet_ledger
     WHERE user_id = ? AND (? OR bucket='main')
     ORDER BY id DESC
     LIMIT 100`,
    [req.user.sub, Boolean(req.user.viewer)]
  );

  res.json({
    transactions: transactions.map(row => ({
      ...row,
      amount: Number(row.amount),
      balance_after: Number(row.balance_after)
    })),
    currency: 'INR',
    source: 'wallet_ledger'
  });
}));

module.exports = router;
