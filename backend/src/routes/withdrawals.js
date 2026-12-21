const express = require('express');
const Joi = require('joi');
const pool = require('../../config/db');
const { requireAuth } = require('../middleware/auth');
const { postToLedger } = require('../../services/ledger');
const { transaction } = require('../../services/club');
const accountHistory = require('./accountHistory');
const { productionReady } = require('../../services/paymentPolicy');

const {validAddress}=require('./usdtPreview');
const router = express.Router();

const safe = fn => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

router.use(requireAuth);
router.use((req,res,next)=>{
  if(req.user.viewer && req.method!=='GET') return res.status(403).json({error:'Demo coins cannot be withdrawn.'});
  next();
});
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

const withdrawSchema = Joi.object({
  amount: Joi.number().strict().precision(2).min(1).max(500000).required(),
  afterId: Joi.string().pattern(/^\d{1,20}$/),
  method: Joi.string().valid('upi', 'bank', 'usdt').required(),
  trc20_address: Joi.string().trim().when('method',{is:'usdt',then:Joi.required(),otherwise:Joi.forbidden()}),
  usdt_amount: Joi.number().strict().positive().precision(6).max(5430)
    .when('method',{is:'usdt',then:Joi.required(),otherwise:Joi.forbidden()}),
  upi_id: Joi.string()
    .trim()
    .max(128)
    .pattern(/^[a-zA-Z0-9.\-_]{2,64}@[a-zA-Z0-9.\-_]{2,64}$/)
    .when('method', { is: 'upi', then: Joi.required(), otherwise: Joi.allow(null, '') }),
  account_number: Joi.string()
    .trim()
    .pattern(/^[0-9]{6,22}$/)
    .when('method', { is: 'bank', then: Joi.required(), otherwise: Joi.allow(null, '') }),
  ifsc_code: Joi.string()
    .trim()
    .uppercase()
    .pattern(/^[A-Z]{4}0[A-Z0-9]{6}$/)
    .when('method', { is: 'bank', then: Joi.required(), otherwise: Joi.allow(null, '') }),
  account_holder: Joi.string().trim().max(100).allow(null, '')
}).required();

async function ensureTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS withdrawal_requests (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      user_id BIGINT UNSIGNED NOT NULL,
      amount DECIMAL(12,2) NOT NULL,
      method VARCHAR(16) NOT NULL,
      upi_id VARCHAR(128) NULL,
      account_number VARCHAR(32) NULL,
      ifsc_code VARCHAR(16) NULL,
      account_holder VARCHAR(100) NULL,
      trc20_address CHAR(34) CHARACTER SET ascii COLLATE ascii_bin NULL,
      usdt_amount DECIMAL(12,6) NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'pending',
      admin_note VARCHAR(255) NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      reviewed_at DATETIME NULL,
      KEY idx_user_id (user_id),
      KEY idx_status (status)
    ) ENGINE=InnoDB
  `);
}

router.get('/', safe(async (req, res) => {
  await ensureTable();
  if (Object.keys(req.query).length) return accountHistory.withdrawals(req, res);
  const [rows] = await pool.query(
    `SELECT
       id, amount, method, upi_id, account_number, ifsc_code,
       account_holder, trc20_address, usdt_amount, status, admin_note, created_at, reviewed_at
     FROM withdrawal_requests
     WHERE user_id = ?
     ORDER BY id DESC
     LIMIT 100`,
    [req.user.sub]
  );

  res.json({
    withdrawals: rows.map(r => ({
      ...r,
      amount: Number(r.amount)
    }))
  });
}));

router.post('/', safe(async (req, res) => {
  await ensureTable();

  if (!await productionReady(pool)) return res.status(503).json({error: 'Withdrawals are unavailable.'});
  const { error, value } = withdrawSchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
    convert: true
  });

  if (error) {
    return res.status(400).json({
      error: error.details?.[0]?.message || 'Invalid withdrawal details.'
    });
  }

  const userId = req.user.sub;
  const amount = Number(value.amount);
  const address = value.trc20_address ?? null;
  const usdt = value.usdt_amount ?? null;
  if (value.method === 'usdt') {
    if (!validAddress(address)) return res.status(400).json({error:'Invalid TRON address. Check the TRC20 address and checksum.'});
    const paise = Math.round(Math.round(usdt * 1000000) * 9210 / 1000000);
    if (paise !== Math.round(amount * 100)) return res.status(400).json({error:'USDT amount must match the rate of ₹92.10.'});
  }

  try {
    const result = await transaction(async db => {
      // Serialize retries, including two tabs submitting against the same history.
      const [[wallet]] = await db.query('SELECT id FROM wallets WHERE user_id = ? FOR UPDATE', [userId]);
      if (!wallet) throw new Error('Wallet not found');
      const [[latest]] = await db.query(
        'SELECT CAST(id AS CHAR) latestId FROM withdrawal_requests WHERE user_id=? ORDER BY id DESC LIMIT 1 FOR UPDATE',
        [userId]
      );
      if (value.afterId != null && value.afterId !== (latest?.latestId || '0')) return null;
      const [[pending]] = await db.query(
        `SELECT id FROM withdrawal_requests WHERE user_id=? AND status IN ('pending', 'approved', 'processing')
           AND amount=? AND method=? AND upi_id <=> ? AND account_number <=> ? AND ifsc_code <=> ? AND trc20_address <=> ?
         LIMIT 1 FOR UPDATE`,
        [userId, amount, value.method, value.method === 'upi' ? value.upi_id : null,
          value.method === 'bank' ? value.account_number : null, value.method === 'bank' ? value.ifsc_code : null, address]
      );
      if (pending) return null;

      const [inserted] = await db.query(
        `INSERT INTO withdrawal_requests
           (user_id, amount, method, upi_id, account_number, ifsc_code, account_holder, trc20_address, usdt_amount, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
        [
          userId,
          amount,
          value.method,
          value.method === 'upi' ? value.upi_id : null,
          value.method === 'bank' ? value.account_number : null,
          value.method === 'bank' ? value.ifsc_code : null,
          value.method === 'bank' ? (value.account_holder || null) : null, address, usdt
        ]
      );

      const ledgerRes = await postToLedger(db, {
        userId,
        bucket: 'main',
        direction: 'debit',
        type: 'withdrawal',
        amount,
        idempotencyKey: `withdraw:req:${inserted.insertId}`,
        note: address ? 'Withdraw '+usdt+' USDT · TRC20 …'+address.slice(-6) :
          value.method === 'upi'
            ? `Withdraw to UPI ${value.upi_id}`
            : `Withdraw to A/C ${value.account_number} (${value.ifsc_code})`
      });

      return {
        id: inserted.insertId,
        balanceAfter: Number(ledgerRes.balanceAfter)
      };
    });

    if (!result) return res.status(409).json({
      error: 'A withdrawal was already requested. Check withdrawal history before trying again.'
    });
    return res.status(201).json({
      success: true,
      id: result.id,
      amount,
      status: 'pending',
      balance: result.balanceAfter,
      message: 'Withdrawal request submitted. Waiting for admin approval.'
    });
  } catch (err) {
    if (err.message === 'Insufficient balance' || err.message === 'Wallet not found') {
      return res.status(400).json({ error: err.message });
    }
    throw err;
  }
}));

module.exports = router;
