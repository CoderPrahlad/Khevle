const {postToLedger} = require('./ledger');

function splitStake(stake, available) {
  const total = Math.round(stake * 100);
  const bonus = Math.min(Math.floor(total / 10), Math.round(available * 100));
  return {cash: (total - bonus) / 100, bonus: bonus / 100};
}

// Caller owns the pick transaction. Serialize against withdrawals and other bets.
async function debitStake(db, userId, stake, id, note, viewer) {
  const debit = {userId, direction:'debit', type:'bet', note};
  let cash = stake;
  if (!viewer) {
    const [[wallet]] = await db.query('SELECT balance,bonus_balance FROM wallets WHERE user_id=? FOR UPDATE', [userId]);
    if (!wallet) throw Error('Wallet not found');
    const split = splitStake(stake, wallet.bonus_balance);
    cash = split.cash;
    if (cash > Number(wallet.balance)) throw Error('Insufficient balance');
    if (split.bonus) await postToLedger(db, {...debit, bucket:'bonus', amount:split.bonus,
      idempotencyKey:'lottery:promo:' + id});
  }
  return postToLedger(db, {...debit, bucket:viewer ? 'bonus' : 'main', amount:cash,
    idempotencyKey:'lottery:bet:' + id});
}

async function creditInvite(db, inviter, member) {
  await db.query(
    "INSERT INTO referrals(referrer_id,referred_id,status,reward_amount,rewarded_at) VALUES(?,?,'rewarded',15,UTC_TIMESTAMP())",
    [inviter, member]
  );
  const credit = {bucket:'bonus', direction:'credit', type:'referral'};
  await postToLedger(db, {...credit, userId:member, amount:50,
    idempotencyKey:'invite:welcome:' + member, note:'Invite welcome bonus'});
  await postToLedger(db, {...credit, bucket:'main', userId:inviter, amount:15,
    idempotencyKey:'invite:reward:' + member, note:'Invite reward (cash)'});
}

module.exports = {splitStake, debitStake, creditInvite};
