const router = require('express').Router();
const Joi = require('joi');
const { requireAuth } = require('../middleware/auth');
const pool = require('../../config/db');
const {
  reject,
  wrap,
  validate,
  eventFields,
  calendar,
  claimKey
} = require('../../services/club');

router.use(requireAuth);
const vip = require('../../services/vip');
router.get('/vip', wrap(async (req,res) => {
  const disabled = req.user.viewer || process.env.REAL_MONEY_ENABLED !== 'true';
  res.set('Cache-Control','no-store').json(disabled ?
    {disabled:true,tiers:vip.tiers,exp:0,level:0,claims:[],history:[]} : await vip.read(req.user.sub));
}));
router.post('/vip/claim', wrap(async (req,res) => {
  if (req.user.viewer || process.env.REAL_MONEY_ENABLED !== 'true') reject(403,'VIP rewards unavailable');
  res.json(await vip.claim(req.user.sub,req.body?.key));
}));

// Read-only member screens have no dependency on the retired practice/claim APIs.
router.get('/activity', wrap(async (req, res) => {
  const demo = req.user.viewer || process.env.REAL_MONEY_ENABLED === 'false';
  const user = req.user.sub;
  const start = new Date(calendar().day + 'T00:00:00+05:30');
  const source = demo
    ? "FROM user_bonuses u JOIN bonuses b ON b.id=u.bonus_id WHERE u.status='completed' AND u.user_id=?"
    : "FROM wallet_ledger u WHERE u.type IN ('bonus','referral') AND u.direction='credit' AND u.bucket='bonus' AND u.user_id=?";
  const [[totals]] = await pool.query(
    `SELECT COALESCE(SUM(u.amount),0) total,
       COALESCE(SUM(IF(u.created_at>=?,u.amount,0)),0) today ${source}`, [start, user]);
  const [claims] = await pool.query(
    `SELECT u.id,u.amount,u.created_at,${demo ? 'b.name' : "CASE WHEN u.type='referral' OR u.idempotency_key LIKE 'vip:%' THEN u.note ELSE 'Wallet bonus' END AS name"}
       ${source} ORDER BY u.id DESC LIMIT 100`, [user]);
  const [events] = demo ? await pool.query(
    `SELECT ${eventFields} FROM bonuses WHERE is_active=1 AND amount>0 AND type<>'referral' ORDER BY id`
  ) : [[]];
  const [[wallet]] = demo ? [[{}]] : await pool.query('SELECT bonus_balance FROM wallets WHERE user_id=?', [user]);
  res.set('Cache-Control','no-store').json({demo, ...totals, available:wallet.bonus_balance, claims, events});
}));

router.get('/invitations', wrap(async (req, res) => {
  const user = req.user.sub;
  const [refs] = await pool.query(
    `SELECT u.id,u.created_at,u.public_id FROM users u
       LEFT JOIN referrals r ON r.referred_id=u.id
       WHERE COALESCE(u.referred_by,r.referrer_id)=? AND u.id<>COALESCE(u.referred_by,r.referrer_id)
       ORDER BY u.id DESC`, [user]);
  const [[{team}]] = await pool.query(
    'SELECT COUNT(*) AS team FROM users t JOIN users d ON d.id=t.referred_by WHERE d.referred_by=?', [user]);
  res.set('Cache-Control','no-store').json({refs,team});
}));

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');

  if (process.env.REAL_MONEY_ENABLED !== 'false' && !req.user.viewer) {
    return res.status(403).json({
      error: 'Demo only'
    });
  }

  next();
});

// Club information, referrals, notifications and practice history
router.get('/', wrap(async (req, res) => {
  const user = req.user.sub;

  const list = async (sql, args = [user]) =>
    (await pool.query(sql, args))[0];

  // Account only needs inbox data until the user opens practice history.
  if(req.query.section==='inbox'){
    const notifications=await list(`SELECT id,title,body,read_at,created_at,user_id IS NULL AS broadcast
      FROM notifications WHERE user_id=? OR user_id IS NULL ORDER BY id DESC LIMIT 80`);
    return res.json({notifications});
  }
  if(req.query.section==='practice'){
    const [games,practice,activity]=await Promise.all([
      list(`SELECT id,game,choice,seconds,closes_at,submitted_at,correct,(correct IS NULL AND earned IS NOT NULL) archived
        FROM demo_picks WHERE user_id=? ORDER BY id DESC LIMIT 80`),
      list(`SELECT s.id,g.code,g.title,s.started_at FROM game_sessions s JOIN games g ON s.game_id=g.id
        WHERE s.user_id=? ORDER BY s.id DESC LIMIT 80`),
      list(`SELECT game,COUNT(DISTINCT seconds,closes_at) rounds,SUM(correct=1) wins
        FROM demo_picks WHERE user_id=? GROUP BY game`)
    ]);
    return res.json({games,practice,activity});
  }

  const [
    events,
    claims,
    refs,
    team,
    notifications,
    games,
    activity,
    practice
  ] = await Promise.all([
    list(
      `SELECT ${eventFields}
       FROM bonuses
       WHERE is_active=1 AND amount>0
       ORDER BY id`,
      []
    ),

    list(
      `SELECT b.name,b.type,u.amount,u.claim_key,u.created_at
       FROM user_bonuses u
       JOIN bonuses b ON b.id=u.bonus_id
       WHERE u.user_id=? AND u.status='completed'
       ORDER BY u.id DESC LIMIT 100`
    ),

    list(
      `SELECT COALESCE(r.id,u.id) id,COALESCE(r.reward_amount,0) reward_amount,COALESCE(r.status,'pending') status,
              u.created_at,r.rewarded_at,u.public_id
       FROM users u LEFT JOIN referrals r ON r.referred_id=u.id
       WHERE COALESCE(u.referred_by,r.referrer_id)=? AND u.id<>COALESCE(u.referred_by,r.referrer_id)
       ORDER BY u.id DESC`
    ),

    list(
      `SELECT COUNT(*) AS n
       FROM users t
       JOIN users d ON t.referred_by=d.id
       WHERE d.referred_by=?`
    ),

    list(
      `SELECT id,title,body,read_at,created_at,
              user_id IS NULL AS broadcast
       FROM notifications
       WHERE user_id=? OR user_id IS NULL
       ORDER BY id DESC
       LIMIT 80`
    ),

    list(
      `SELECT game,choice,seconds,closes_at,correct,(correct IS NULL AND earned IS NOT NULL) archived
       FROM demo_picks
       WHERE user_id=?
       ORDER BY id DESC
       LIMIT 80`
    ),

    list(
      `SELECT game,
              COUNT(*) AS rounds,
              SUM(correct=1) AS wins
       FROM demo_picks
       WHERE user_id=?
       GROUP BY game`
    ),

    list(
      `SELECT s.id,g.code,g.title,s.started_at
       FROM game_sessions s
       JOIN games g ON s.game_id=g.id
       WHERE s.user_id=?
       ORDER BY s.id DESC
       LIMIT 80`
    )
  ]);

  const utcDate = d => d?.toISOString() ?? null;

  const date = calendar();

  const keys = new Set(
    claims.map(c => c.claim_key)
  );

  res.json({
    events: events.map(e => ({
      ...e,
      valid_from: utcDate(e.valid_from),
      valid_to: utcDate(e.valid_to),
      claimed: keys.has(claimKey(e, date))
    })),
    claims,
    refs,
    team: team[0]?.n || 0,
    notifications,
    games,
    activity,
    practice,
    ...date
  });
}));

// Practice sessions do not affect balances
router.post('/practice', wrap(async (req, res) => {
  const { code } = validate(
    Joi.object({
      code: Joi.string()
        .alphanum()
        .max(80)
        .required()
    }),
    req.body
  );

  if (
    Object.hasOwn(
      require('../../services/draws').games,
      code
    )
  ) {
    reject(400, 'Use the lottery page.');
  }

  const [row] = await pool.query(
    `INSERT INTO game_sessions
       (user_id,game_id,status,ended_at)
     SELECT ?,g.id,'ended',NOW()
     FROM games g
     JOIN game_categories c
       ON g.category_id=c.id
     JOIN game_providers gp ON gp.id=g.provider_id AND gp.status='active' AND gp.mode='sandbox' AND gp.code='internal'
     WHERE g.code=?
       AND c.is_active=1
       AND g.status='active'
     LIMIT 1`,
    [req.user.sub, code]
  );

  if (!row.affectedRows) {
    reject(404, 'Game unavailable.');
  }

  res.status(201).json({
    id: row.insertId
  });
}));

// Update profile
router.patch('/profile', wrap(async (req, res) => {
  const { nickname, avatar } = validate(
    Joi.object({
      nickname: Joi.string()
        .trim()
        .min(2)
        .max(50)
        .required(),
      avatar: Joi.number()
        .integer()
        .min(1)
        .max(6)
        .required()
    }),
    req.body
  );

  await pool.query(
    `UPDATE users
     SET nickname=?,avatar_url=?
     WHERE id=?`,
    [
      nickname,
      'club:' + avatar,
      req.user.sub
    ]
  );

  res.json({
    nickname,
    avatar_url: 'club:' + avatar
  });
}));

// Mark notifications as read
router.post('/read', wrap(async (req, res) => {
  await pool.query(
    `UPDATE notifications
     SET read_at=NOW()
     WHERE user_id=?
       AND read_at IS NULL`,
    [req.user.sub]
  );

  res.json({ ok: true });
}));

// Customer support
router.post('/support', wrap(async (req, res) => {
  const { body } = validate(
    Joi.object({
      body: Joi.string()
        .trim()
        .min(4)
        .max(1000)
        .required()
    }),
    req.body
  );

  const [ticket] = await pool.query(
    `INSERT INTO audit_logs
       (actor_type,actor_id,action,new_value)
     VALUES('user',?,'club.support',?)`,
    [
      req.user.sub,
      JSON.stringify({ body })
    ]
  );

  res.status(201).json({
    id: ticket.insertId
  });
}));

// Demo Coins bonus claims permanently disabled
router.post('/claim', (req, res) => {
  return res.status(410).json({
    error: 'Demo Coins rewards have been discontinued.',
    code: 'DEMO_REWARDS_RETIRED'
  });
});

// Referral tracking remains available.
// Referral coin payouts are permanently disabled.
router.post('/referrals/:id/claim', (req, res) => {
  return res.status(410).json({
    error: 'Referral coin rewards have been discontinued.',
    code: 'REFERRAL_REWARDS_RETIRED'
  });
});

module.exports = router;
