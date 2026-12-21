const crypto = require('crypto');
const pool = require('../config/db');

// Balance sirf isi function se badlega: transaction + row lock + idempotency key
// Caller owns the transaction so a game entry and its debit can commit together.
async function postToLedger(conn, { userId, bucket = 'main', direction, type, amount, idempotencyKey, note = null, adminId = null }) {
  if (!['main', 'bonus'].includes(bucket)) throw new Error('Invalid bucket');
  if (!['credit', 'debit'].includes(direction)) throw new Error('Invalid direction');
  const paise = Math.round(Number(amount) * 100);
  if (!Number.isSafeInteger(paise) || paise <= 0) throw new Error('Invalid amount');
  if (!idempotencyKey) throw new Error('idempotencyKey required');

  const [[wallet]] = await conn.query('SELECT * FROM wallets WHERE user_id = ? FOR UPDATE', [userId]);
  if (!wallet) throw new Error('Wallet not found');

  const [[old]] = await conn.query(
    'SELECT txn_id, user_id, balance_after FROM wallet_ledger WHERE idempotency_key = ? FOR UPDATE',
    [idempotencyKey]
  );
  if (old) {
    if (Number(old.user_id) !== Number(userId)) throw new Error('idempotencyKey already used');
    return { txnId: old.txn_id, balanceAfter: old.balance_after, duplicate: true };
  }

  const column = bucket === 'main' ? 'balance' : 'bonus_balance';
  const next = Math.round(wallet[column] * 100) + (direction === 'credit' ? paise : -paise);
  if (next < 0) throw new Error('Insufficient balance');

  const txnId = crypto.randomUUID();
  await conn.query(`UPDATE wallets SET ${column} = ?, version = version + 1 WHERE id = ?`, [next / 100, wallet.id]);
  await conn.query(
    `INSERT INTO wallet_ledger
       (txn_id, idempotency_key, wallet_id, user_id, bucket, direction, type, amount, balance_after, note, admin_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [txnId, idempotencyKey, wallet.id, userId, bucket, direction, type, paise / 100, next / 100, note, adminId]
  );
  return { txnId, balanceAfter: next / 100, duplicate: false };
}

async function applyTransaction(entry) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await postToLedger(conn,entry);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { applyTransaction, postToLedger };
