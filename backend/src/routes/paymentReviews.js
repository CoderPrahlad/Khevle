
const express = require('express');
const Joi = require('joi');
const { transaction, reject, validate, wrap } = require('../../services/club');
const { postToLedger } = require('../../services/ledger');
const { providerPolicy, productionReady } = require('../../services/paymentPolicy');

const transition = {
  pending: { accept: 'completed', approve: 'approved', reject: 'rejected' },
  approved: { accept: 'completed', process: 'processing', reject: 'rejected' },
  processing: { accept: 'completed', complete: 'completed', reject: 'rejected' }
};

const review = Joi.object({
  action: Joi.string()
    .valid('accept', 'approve', 'process', 'reject', 'complete')
    .required(),
  remarks: Joi.string().trim().allow('').max(255),
  reference: Joi.string().trim().min(1).max(100).when('action', {
    is: 'complete',
    then: Joi.required(),
    otherwise: Joi.when('action', { is: 'accept', then: Joi.optional(), otherwise: Joi.forbidden() })
  })
});

async function confirm(db, payment, outcome) {
  const policy = providerPolicy();

  if (!policy || !payment?.gateway_txn_id || !await productionReady(db)) {
    reject(409, 'No authorized payment confirmation is available.');
  }

  const [[proof]] = await db.query(
    `SELECT c.id
     FROM payment_callbacks c
     JOIN payment_providers p ON p.id = c.provider_id
     WHERE p.id = ?
       AND p.code = ?
       AND p.mode = ?
       AND p.status = 'active'
       AND BINARY c.event_id = ?
       AND c.signature_valid = 1
       AND c.processed = 1
       AND c.process_result = ?
     FOR UPDATE`,
    [
      payment.provider_id,
      policy.code,
      policy.mode,
      payment.gateway_txn_id,
      outcome
    ]
  );

  if (!proof) {
    reject(409, 'A verified provider confirmation is required.');
  }
}

async function record(db, req, row, kind, status, entry, extra = {}) {
  const deposit = kind === 'Deposit';

  const newValue = {
    action: req.body.action,
    status,
    amount: row.amount,
    user_id: row.user_id,
    txn_id: entry?.txnId,
    ...extra
  };

  await db.query(
    `INSERT INTO audit_logs
      (actor_type, actor_id, action, entity_type, entity_id,
       old_value, new_value, ip_address)
     VALUES ('admin', ?, ?, ?, ?, ?, ?, ?)`,
    [
      req.admin.id,
      deposit ? 'manual_deposit.review' : 'withdrawal.review',
      deposit ? 'manual_payment_request' : 'withdrawal_request',
      row.id,
      JSON.stringify({ status: row.status }),
      JSON.stringify(newValue),
      req.ip
    ]
  );

  const message = kind + ' request #' + row.id + ' is ' + status + '.';

  const detail = entry
    ? (deposit ? ' Wallet credited.' : ' Wallet refunded.')
    : '';

  await db.query(
    'INSERT INTO notifications(user_id, title, body) VALUES (?, ?, ?)',
    [
      row.user_id,
      kind + ' ' + status,
      message + detail
    ]
  );

  const result = {
    id: row.id,
    user_id: row.user_id,
    amount: row.amount,
    status
  };

  if (deposit) result.utr = row.utr;

  return {
    success: true,
    message: message + detail,
    balance: entry?.balanceAfter,
    [kind.toLowerCase()]: result
  };
}

async function credit(db, req, row, type, key) {
  const entry = await postToLedger(db, {
    userId: row.user_id,
    direction: 'credit',
    amount: row.amount,
    type,
    idempotencyKey: key,
    note: type + ' #' + row.id,
    adminId: req.admin.id
  });

  if (entry.duplicate) {
    reject(409, 'A credit already exists. Reconciliation required.');
  }

  return entry;
}

async function depositReview(db, req) {
  const { action } = validate(
    Joi.object({
      action: Joi.string().valid('approve', 'reject').required()
    }),
    req.body
  );

  const [[row]] = await db.query(
    'SELECT * FROM manual_payment_requests WHERE id = ? FOR UPDATE',
    [req.params.id]
  );

  if (!row) reject(404, 'Deposit request not found.');
  if (row.status !== 'pending') reject(409, 'Deposit already reviewed.');

  const status = action === 'approve' ? 'approved' : 'rejected';
  let entry;
  const confirmation = {};

  if (action === 'approve') {
    // Never turn another member's reference or an unsettled gateway payment into a manual credit.
    const [matches] = await db.query(
      `SELECT id, user_id, amount, status, provider_id, gateway_txn_id, ledger_txn_id
       FROM deposits WHERE gateway_txn_id = ? FOR UPDATE`,
      [row.utr]
    );
    const payment = matches[0];
    if (payment) {
      if (matches.length !== 1 || String(payment.user_id) !== String(row.user_id) ||
          Number(payment.amount) !== Number(row.amount) || payment.status !== 'success' ||
          payment.gateway_txn_id !== row.utr || payment.ledger_txn_id) {
        reject(409, 'Provider payment is unmatched, unsettled or already credited.');
      }
      await confirm(db, payment, 'deposit.success');
      entry = await credit(db, req, row, 'deposit', 'deposit:provider:' + payment.id);
      await db.query(
        'UPDATE deposits SET ledger_txn_id = ?, reviewed_by = ? WHERE id = ?',
        [entry.txnId, req.admin.id, payment.id]
      );
      confirmation.confirmation_type = 'provider';
    } else {
      // The authorized reviewer is confirming a manual receipt. Do not create a gateway event.
      if (!await productionReady(db)) reject(409, 'Production payments are unavailable.');
      entry = await credit(db, req, row, 'deposit', 'deposit:manual:' + row.id);
      confirmation.confirmation_type = 'manual_admin_confirmed';
      confirmation.confirmed_by = req.admin.id;
    }
  }

  await db.query(
    `UPDATE manual_payment_requests
     SET status = ?, reviewed_by = ?, reviewed_at = NOW()
     WHERE id = ?`,
    [status, req.admin.id, row.id]
  );

  return record(db, req, row, 'Deposit', status, entry, confirmation);
}

async function withdrawalReview(db, req) {
  const { action, remarks, reference } = validate(review, req.body);

  const [[row]] = await db.query(
    `SELECT id, user_id, amount, method, status, admin_note
     FROM withdrawal_requests
     WHERE id = ?
     FOR UPDATE`,
    [req.params.id]
  );

  if (!row) reject(404, 'Withdrawal request not found.');

  const status = transition[row.status]?.[action];

  if (!status) {
    reject(
      409,
      'Withdrawal already reviewed or status changed. Refresh and retry.'
    );
  }

  const [[hold]] = await db.query(
    `SELECT txn_id, user_id, bucket, direction, amount, type
     FROM wallet_ledger
     WHERE idempotency_key = ?
     FOR UPDATE`,
    ['withdraw:req:' + row.id]
  );

  if (
    hold &&
    (
      String(hold.user_id) !== String(row.user_id) ||
      hold.direction !== 'debit' ||
      hold.bucket !== 'main' ||
      !['withdrawal', ''].includes(hold.type) ||
      Number(hold.amount) !== Number(row.amount)
    )
  ) {
    reject(409, 'Debit mismatch. Reconciliation required.');
  }

  if (!hold && action !== 'reject') {
    reject(409, 'Original wallet debit missing.');
  }

  let entry;
  let manualConfirmation = null;

  if (hold && ['reject', 'complete', 'accept'].includes(action)) {
    const [payments] = await db.query(
      `SELECT user_id, amount, payout_method, status,
              provider_id, gateway_txn_id
       FROM withdrawals
       WHERE hold_ledger_txn_id = ?
       FOR UPDATE`,
      [hold.txn_id]
    );

    const payment = payments[0];

    if (
      payments.length > 1 ||
      (
        payment &&
        (
          String(payment.user_id) !== String(row.user_id) ||
          Number(payment.amount) !== Number(row.amount) ||
          payment.payout_method !== row.method
        )
      )
    ) {
      reject(409, 'Payout mismatch. Reconciliation required.');
    }

    if (status === 'completed') {
      if (payment && ['failed', 'cancelled', 'rejected'].includes(payment.status)) {
        await confirm(db, payment, 'withdrawal.' + payment.status);
      }
      // A live provider payout must never be bypassed.
      if (
        payment &&
        !['failed', 'cancelled', 'rejected'].includes(payment.status)
      ) {
        reject(
          409,
          'A provider payout exists. Reconcile it before manual completion.'
        );
      }

      if (row.method === 'usdt' && !/^[a-f0-9]{64}$/i.test(reference || ''))
        reject(400, 'Enter the TRC20 payout transaction ID after completing the transfer.');
      const normalizedReference = reference || null;

      // References are admin-entered manual payment records,
      // not independently provider-verified transactions.
      const [existing] = await db.query(
        `SELECT id
         FROM manual_withdrawal_confirmations
         WHERE withdrawal_request_id = ?
            OR payment_reference = ?
         FOR UPDATE`,
        [row.id, normalizedReference]
      );

      if (existing.length) {
        reject(
          409,
          'This withdrawal or payment reference is already confirmed.'
        );
      }

      // With no external reference the audit entry itself records the manual decision.
      if (normalizedReference) await db.query(
        `INSERT INTO manual_withdrawal_confirmations
          (withdrawal_request_id, user_id, amount,
           payment_reference, confirmed_by, confirmed_at)
         VALUES (?, ?, ?, ?, ?, NOW())`,
        [
          row.id,
          row.user_id,
          row.amount,
          normalizedReference,
          req.admin.id
        ]
      );

      manualConfirmation = {
        confirmation_type: 'manual_admin_confirmed',
        payment_reference: normalizedReference,
        confirmed_by: req.admin.id
      };
    } else {
      if (payment) {
        if (!['failed', 'cancelled', 'rejected'].includes(payment.status)) {
          reject(409, 'A payout is in progress or paid.');
        }

        await confirm(db, payment, 'withdrawal.' + payment.status);
      }

      entry = await credit(
        db,
        req,
        row,
        'withdrawal_refund',
        'withdraw:refund:' + row.id
      );
    }
  }

  await db.query(
    `UPDATE withdrawal_requests
     SET status = ?, admin_note = ?, reviewed_at = NOW()
     WHERE id = ?`,
    [
      status,
      remarks ?? row.admin_note,
      row.id
    ]
  );

  return record(
    db,
    req,
    row,
    'Withdrawal',
    status,
    entry,
    manualConfirmation || {}
  );
}

module.exports = (authenticate, can) => {
  const router = express.Router();

  function handler(fn) {
    return wrap(async (req, res) => {
      if (!/^[1-9]\d{0,19}$/.test(req.params.id)) {
        reject(400, 'Invalid request ID.');
      }

      const result = await transaction(db => fn(db, req));

      res.set('Cache-Control', 'no-store').json(result);
    });
  }

  router.patch(
    '/deposits/:id',
    authenticate,
    can('records.review'),
    handler(depositReview)
  );

  router.patch(
    '/withdrawals/:id',
    authenticate,
    can('withdrawals.view'),
    can('withdrawals.manage'),
    handler(withdrawalReview)
  );

  return router;
};
