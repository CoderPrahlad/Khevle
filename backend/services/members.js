const { randomInt, randomBytes } = require('node:crypto');

async function inviteCode(db) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = String(randomInt(100000000000, 1000000000000));
    const [[taken]] = await db.query(
      'SELECT 1 FROM users WHERE referral_code=? UNION ALL SELECT 1 FROM club_invite_codes WHERE code=? LIMIT 1',
      [code, code]
    );
    if (!taken) return code;
  }
  throw new Error('Could not allocate an invitation code');
}

async function createMember(db, {login, hash, inviter = null, name = null}) {
  const code = await inviteCode(db);
  const publicId = randomBytes(5).toString('hex').toUpperCase();
  const [result] = await db.query(
    `INSERT INTO users(public_id,mobile,password_hash,referral_code,referred_by,nickname,status)
     VALUES(?,?,?,?,?,?,'active')`,
    [publicId, login, hash, code, inviter, name]
  );
  const uid = result.insertId;
  await db.query('INSERT INTO club_invite_codes(user_id,code) VALUES(?,?)', [uid,code]);
  await db.query('INSERT INTO wallets(user_id,balance,bonus_balance) VALUES(?,0,0)', [uid]);
  return uid;
}

module.exports = {inviteCode, createMember};
