const tiers = require('../config/vip.json');
const {reject, transaction} = require('./club');
const {postToLedger} = require('./ledger');
const pool = require('../config/db');

const tierFor = exp => tiers.findLast(t => exp >= t.exp);
function cycle(now) {
  // 02:00 IST on day one is 20:30 UTC on the preceding day.
  const shifted = new Date(now + 210 * 60000);
  const boundary = delta => Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth()+delta, 1) - 210 * 60000;
  return {key:shifted.toISOString().slice(0,7), cutoff:new Date(boundary(0)),
    previous:new Date(boundary(-1)), days:Math.ceil((boundary(1)-now)/86400000)};
}

async function snapshot(db, uid) {
  const period = cycle(Date.now());
  const [[stats]] = await db.query(
    `SELECT COALESCE(SUM(amount),0) exp,
       COALESCE(SUM(IF(created_at < ?,amount,0)),0) prior,
       COALESCE(SUM(IF(created_at >= ? AND created_at < ?,amount,0)),0) turnover
     FROM wallet_ledger WHERE user_id=? AND type='bet' AND direction='debit'
       AND bucket='main' AND idempotency_key LIKE 'lottery:bet:%'`,
    [period.cutoff, period.previous, period.cutoff, uid]);
  const [history] = await db.query(
    "SELECT id,idempotency_key AS claimKey,amount,note,created_at FROM wallet_ledger WHERE user_id=? AND idempotency_key LIKE 'vip:%' ORDER BY id DESC", [uid]);
  const keys = new Set(history.map(row => row.claimKey));
  const active = tierFor(stats.exp);
  const prior = tierFor(stats.prior);
  const monthly = (prior.monthly * 100 + Math.floor(Math.round(stats.turnover * 100) * prior.rebateBps / 10000)) / 100;
  const claims = [];
  for (const tier of tiers.slice(1, active.id+1)) {
    const key = 'vip:level:' + uid + ':' + tier.id;
    if (!keys.has(key)) claims.push({key,kind:'level',level:tier.id,amount:tier.level,note:'VIP'+tier.id+' level up reward'});
  }
  const key = 'vip:monthly:' + uid + ':' + period.key;
  if (monthly && !keys.has(key)) claims.push({key,kind:'monthly',level:prior.id,amount:monthly,note:'VIP'+prior.id+' monthly reward + rebate'});
  return {tiers,level:active.id,exp:Number(stats.exp),days:period.days,history,claims,cycle:period.key};
}

async function claim(uid, key) {
  return transaction(async db => {
    const [[wallet]] = await db.query('SELECT id FROM wallets WHERE user_id=? FOR UPDATE',[uid]);
    if (!wallet) reject(404,'Wallet unavailable');
    const reward = (await snapshot(db,uid)).claims.find(c => c.key === key);
    if (!reward) reject(409,'Reward unavailable or already received.');
    await postToLedger(db,{userId:uid,bucket:'main',direction:'credit',type:'bonus',
      amount:reward.amount,note:reward.note,idempotencyKey:reward.key});
    return {received:reward.amount};
  });
}

module.exports = {cycle,tierFor,tiers,claim,read:uid=>snapshot(pool,uid)};
