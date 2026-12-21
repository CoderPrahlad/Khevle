const { productionReady } = require('../../services/paymentPolicy');
const pool = require('../../config/db');
const { games } = require('../../services/draws');

const transactionTypes = ['deposit', 'withdrawal', 'withdrawal_refund', 'bet', 'win', 'refund', 'bonus', 'referral', 'adjustment'];
const withdrawalStates = {
  pending: ['pending'], approved: ['approved'], processing: ['processing'], successful: ['successful', 'success', 'completed', 'paid'],
  rejected: ['rejected', 'declined'], failed: ['failed', 'cancelled', 'canceled']
};

// Date filters use the same India calendar day as the account UI.
// Only server-owned column expressions are passed to these helpers.
function filters(req, res, owner, timestamp) {
  const { page = '1', date } = req.query;
  const invalid = () => {
    res.status(400).json({ error: 'Invalid history filter.' });
    return null;
  };
  if (typeof page !== 'string' || !/^[1-9]\d{0,6}$/.test(page)) return invalid();
  const conditions = [owner + ' = ?'];
  const args = [req.user.sub];
  if (date) {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return invalid();
    const day = new Date(date + 'T00:00:00Z');
    if (!Number.isFinite(+day) || day.toISOString().slice(0, 10) !== date) return invalid();
    const start = +day - 330 * 60000;
    conditions.push(timestamp + ' >= ? AND ' + timestamp + ' < ?');
    args.push(new Date(start), new Date(start + 86400000));
  }
  return {
    invalid,
    add(condition, ...values) {
      conditions.push(condition);
      args.push(...values);
    },
    async read(select, order, size = 10) {
      const [rows] = await pool.query(
        select + ' WHERE ' + conditions.join(' AND ') + ' ORDER BY ' + order + ' DESC LIMIT ? OFFSET ?',
        [...args, size, (Number(page) - 1) * size]
      );
      return {
        page: Number(page), size, total: Number(rows[0]?.total || 0),
        rows: rows.map(({ total, ...row }) => row)
      };
    }
  };
}

async function transactions(req, res) {
  const q = filters(req, res, 'user_id', 'created_at');
  if (!q) return;
  if (!req.user.viewer) q.add("bucket='main'");
  const type = req.query.type;
  // Older withdrawal debits have an empty enum value. Preserve the original ledger.
  const kind = "CASE WHEN type = '' AND idempotency_key LIKE 'withdraw:req:%' THEN 'withdrawal' ELSE type END";
  if (type) {
    if (type === 'vip') q.add("(ref_type = 'vip' OR idempotency_key LIKE 'vip:%')");
    else if (transactionTypes.includes(type)) q.add(kind + ' = ?', type);
    else return q.invalid();
  }
  const { rows, ...meta } = await q.read(
    `SELECT COUNT(*) OVER() total, txn_id, bucket, direction, ${kind} AS type,
       amount, balance_after, created_at FROM wallet_ledger`, 'id'
  );
  res.json({ ...meta, transactions: rows, currency: 'INR', source: 'wallet_ledger' });
}

async function withdrawals(req, res) {
  const q = filters(req, res, 'user_id', 'created_at');
  if (!q) return;
  const { status, method } = req.query;
  if (method) {
    if (!['arpay', 'bank', 'upi', 'usdt'].includes(method)) return q.invalid();
    q.add('method = ?', method);
  }
  if (status) {
    if (!Object.hasOwn(withdrawalStates, status) || typeof status !== 'string') return q.invalid();
    q.add('status IN (?)', withdrawalStates[status]);
  }
  const { rows, ...meta } = await q.read(
    `SELECT COUNT(*) OVER() total, CAST(id AS CHAR) id, amount, method, trc20_address, usdt_amount, status, admin_note, created_at, reviewed_at,
       CASE WHEN method='usdt' THEN (SELECT payment_reference FROM manual_withdrawal_confirmations m WHERE m.withdrawal_request_id=w.id AND m.user_id=w.user_id) END AS txid
       FROM withdrawal_requests w`, 'w.id'
  );
  const withdrawalsEnabled = !req.user.viewer && await productionReady(pool);
  res.json({ ...meta, withdrawals: rows, withdrawalsEnabled });
}

async function bets(req, res) {
  const { category = 'lottery', game } = req.query;
  if (category !== 'lottery') {
    const categories = { casino: ['casino', 'slots'], fishing: ['fishing'], rummy: ['rummy', 'pvc'] };
    const q = filters(req, res, 't.user_id', 't.created_at');
    if (!q) return;
    if (typeof category !== 'string' || !Object.hasOwn(categories, category)) return q.invalid();
    q.add("t.type = 'bet' AND c.code IN (?)", categories[category]);
    const [options] = await pool.query(
      `SELECT DISTINCT g.code, g.title FROM game_transactions t
       JOIN games g ON g.id=t.game_id JOIN game_categories c ON c.id=g.category_id
       WHERE t.user_id=? AND t.type='bet' AND c.code IN (?) ORDER BY g.title`,
      [req.user.sub, categories[category]]
    );
    if (game) {
      if (typeof game !== 'string' || game.length > 80) return q.invalid();
      q.add('g.code = ?', game);
    }
    const { rows, ...meta } = await q.read(
      `SELECT COUNT(*) OVER() total, t.provider_txn_id id, g.code game, g.title, t.round_id period,
        t.status, t.amount stake, t.created_at submitted_at
       FROM game_transactions t JOIN games g ON g.id=t.game_id
       JOIN game_categories c ON c.id=g.category_id`, 't.id'
    );
    return res.json({ ...meta, bets: rows, options });
  }

  const q = filters(req, res, 'p.user_id', 'COALESCE(p.submitted_at, FROM_UNIXTIME(p.closes_at / 1000))');
  if (!q) return;
  if (game) {
    if (typeof game !== 'string' || !Object.hasOwn(games, game)) return q.invalid();
    q.add('p.game = ?', game);
  }
  // Pick rewards also exist on older practice records. Only a posted debit is a stake.
  // Settlement stores integer points in demo_picks, so take exact payouts from the ledger.
  const { rows, ...meta } = await q.read(
    `SELECT COUNT(*) OVER() total, CAST(p.id AS CHAR) id, p.game, p.seconds, p.closes_at,
        p.submitted_at, p.choice, p.correct, p.earned, r.result, IF(debit.id IS NULL,NULL,p.reward) stake, credit.amount payout
     FROM demo_picks p
     LEFT JOIN demo_rounds r ON r.game=p.game AND r.seconds=p.seconds AND r.closes_at=p.closes_at
     LEFT JOIN wallet_ledger debit ON debit.user_id=p.user_id AND debit.direction='debit'
       AND debit.idempotency_key=CONCAT('lottery:bet:', p.id)
     LEFT JOIN wallet_ledger credit ON credit.user_id=p.user_id AND credit.direction='credit'
       AND credit.idempotency_key=CONCAT('lottery:win:', p.id)`, 'p.id'
  );
  res.json({
    ...meta,
    options: Object.entries(games).map(([code, title]) => ({ code, title })),
    bets: rows.map(({ result, correct, earned, ...row }) => ({
      ...row, title: games[row.game] || row.game,
      result: result ? JSON.parse(result) : null,
      status: correct == null ? (earned == null ? 'pending' : 'archived') : correct ? 'won' : 'lost',
      payout: row.payout ?? (row.stake != null && correct === 0 ? 0 : null),
      points: row.stake == null ? earned : null
    }))
  });
}

module.exports = { transactions, withdrawals, bets };
