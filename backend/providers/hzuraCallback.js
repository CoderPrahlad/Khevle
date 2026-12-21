const express = require('express');
const {createHmac, timingSafeEqual} = require('node:crypto');

// Single-process sandbox only. No connection to player wallets.
module.exports = function callback(env = process.env) {
  const router = express.Router();
  const balances = new Map(), transactions = new Map(), refunded = new Set();
  router.post('/', express.raw({type:'application/json', limit:'32kb', inflate:false}), (req,res) => {
    res.set('Cache-Control','no-store');
    const secret = env.HZURA_SANDBOX_CALLBACK_SECRET?.trim();
    const fail = (status,error='invalid_request') => res.status(status).json({error});
    if (!secret) return fail(503,'sandbox_not_configured');
    const timestamp = req.get('X-Hzura-Timestamp') || '';
    const sig = req.get('X-Hzura-Signature') || '';
    if (!Buffer.isBuffer(req.body) || !/^\d{10}$/.test(timestamp) ||
        Math.abs(Date.now()/1000-Number(timestamp)) > 300 || !/^[a-f0-9]{64}$/.test(sig)) return fail(401);
    const expected = createHmac('sha256',secret).update(timestamp+'.').update(req.body).digest();
    if (!timingSafeEqual(expected,Buffer.from(sig,'hex'))) return fail(401);
    let data;
    try { data = JSON.parse(req.body.toString('utf8')); } catch { return fail(400); }
    const {operation:op,player_id:player,currency,transaction_id:id,amount,reason,reference_transaction_id:ref} = data || {};
    if (typeof player !== 'string' || !/^sandbox-[\w-]{1,100}$/.test(player)) return fail(404,'player_not_found');
    if (currency !== 'INR') return fail(400);
    const balance = balances.get(player) ?? 1000000n;
    const format = n => String(n/100n)+'.'+String(n%100n).padStart(2,'0');
    if (op === 'BALANCE') return res.json({balance:format(balance)});
    const validId = value => typeof value === 'string' && value.length > 0 && value.length <= 256;
    if (!validId(id) || typeof amount !== 'string' || !/^\d{1,14}\.\d{2}$/.test(amount) ||
        !(op === 'DEBIT' && reason === 'BET' || op === 'CREDIT' && ['WIN','REWARD'].includes(reason) ||
          op === 'ROLLBACK' && reason === 'REFUND' && validId(ref) && ref !== id)) return fail(400);
    const cents = BigInt(amount.replace('.',''));
    const fingerprint = JSON.stringify([player,op,reason,amount,ref,data.game_id,data.round_id]);
    const previous = transactions.get(id);
    if (previous) return previous.fingerprint === fingerprint ?
      res.status(previous.status).json(previous.body) : fail(409);
    if (transactions.size >= 50000) return fail(503,'sandbox_full');
    function record(status,body) {
      transactions.set(id,{fingerprint,status,body,player,op,cents});
      return res.status(status).json(body);
    }
    let next = balance;
    if (op === 'DEBIT') {
      if (refunded.has(id)) return record(400,{error:'invalid_request'});
      if (balance < cents) return record(400,{error:'insufficient_balance'});
      next -= cents;
    } else if (op === 'CREDIT') {
      next += cents;
    } else {
      const debit = transactions.get(ref);
      if (debit && (debit.op !== 'DEBIT' || debit.player !== player || debit.cents !== cents)) return fail(400);
      if (debit?.status === 200 && !refunded.has(ref)) next += debit.cents;
      refunded.add(ref);
    }
    balances.set(player,next);
    return record(200,{balance:format(next)});
  });
  return router;
};
