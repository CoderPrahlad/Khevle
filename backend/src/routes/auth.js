
const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { createMember } = require('../../services/members');
const Joi = require('joi');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const pool = require('../../config/db');
const {creditInvite} = require('../../services/rewards');
const { signAccess, signRefresh, verifyRefresh } = require('../utils/jwt');
const { generateOtp, saveOtp, verifyOtp, sendOtp } = require('../utils/otp');
const { requireAuth } = require('../middleware/auth');

const phoneSchema = Joi.string().pattern(/^[6-9]\d{9}$/).required();

function validatePhone(phone) {
  return phoneSchema.validate(phone);
}

const puzzle = require('../../services/puzzle');
const limits = require('../../services/requestLimits');
router.get('/puzzle',limits.puzzle,async (req,res,next)=>{
  const {action,previous} = req.query;
  if (!['login','register'].includes(action)) return res.sendStatus(400);
  try {
    res.set('Cache-Control','no-store').json(await puzzle.generate(action,previous));
  } catch (err) { next(err); }
});

const otpLimiter = rateLimit({
  windowMs: 60_000,
  max: 3,
  message: { error: 'Too many OTP requests' }
});

const loginLimiter = limits.login('phone',10);

const hashToken = token =>
  crypto.createHash('sha256').update(token).digest('hex');

const safe = fn => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

async function createSession(userId, req, db = pool) {
  const refreshToken = signRefresh({
    sub: userId,
    role: 'user'
  });

  const [session] = await db.query(
    `INSERT INTO user_sessions
      (user_id, token_hash, ip_address, user_agent, expires_at)
     VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY))`,
    [
      userId,
      hashToken(refreshToken),
      req.ip,
      (req.headers['user-agent'] || '').slice(0, 255)
    ]
  );

  const accessToken = signAccess({
    sub: userId,
    role: 'user',
    sid: session.insertId
  });

  return { accessToken, refreshToken, userId };
}

// Save a notification after a successful login.
// Notification failure must not block account access.
async function createLoginNotification(userId, db = pool) {
  try {
    const [[timeRow]] = await db.query(
      `SELECT DATE_FORMAT(
        UTC_TIMESTAMP() + INTERVAL 330 MINUTE,
        '%Y-%m-%d %H:%i:%s'
      ) AS login_time`
    );

    const loginTime = timeRow?.login_time || 'Unknown';

    const message =
      `Your account was successfully logged in on ` +
      `${loginTime} (IST). ` +
      `If this wasn't you, change your password ` +
      `and contact customer support.`;

    await db.query(
      `INSERT INTO notifications (user_id, title, body)
       VALUES (?, ?, ?)`,
      [userId, 'Login Alert', message]
    );
  } catch (err) {
    console.error(
      'Login notification could not be saved:',
      err.code || err.message
    );
  }
}

// Registration is password-based. OTPs are reserved for password recovery.
const registrationLimiter = rateLimit({
  windowMs: 60_000,
  max: 5,
  message: { error: 'Too many registration attempts' }
});

router.post('/register', registrationLimiter, puzzle.check('register'), safe(async (req, res) => {
  const schema = Joi.object({
    phone: phoneSchema,
    password: Joi.string().min(8).max(64).required(),
    referral_code: Joi.string().trim()
      .alphanum()
      .max(20)
      .optional()
      .allow('')
  });

  const { error, value } = schema.validate(req.body);

  if (error) {
    return res.status(400).json({
      error: error.details[0].message
    });
  }

  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      'SELECT id FROM users WHERE mobile = ?',
      [value.phone]
    );

    if (rows.length) {
      await conn.rollback();
      return res.status(409).json({
        error: 'Phone already registered'
      });
    }

    let referredById = null;
    let eligible = false;

    if (value.referral_code) {
      const [ref] = await conn.query(
        `SELECT u.id, v.user_id AS viewer FROM users u LEFT JOIN club_invite_codes c ON c.user_id=u.id LEFT JOIN club_viewers v ON v.user_id=u.id
         WHERE (u.referral_code=? OR c.code=?) AND u.status='active' AND u.mobile<>?`,
        [value.referral_code, value.referral_code, value.phone]
      );

      if (!ref.length) {
        await conn.rollback();
        return res.status(400).json({
          error: 'Invalid invitation code'
        });
      }

      referredById = ref[0].id;
      eligible = !ref[0].viewer && process.env.REAL_MONEY_ENABLED === 'true';
    }

    const hash = await bcrypt.hash(value.password, 10);
    const userId = await createMember(conn, {
      login: value.phone,
      hash,
      inviter: referredById
    });

    if (eligible) {
      await creditInvite(conn, referredById, userId);
    } else if (referredById) {
      await conn.query(
        `INSERT INTO referrals(referrer_id,referred_id,status,reward_amount)
         SELECT ?, ?, IF(? AND EXISTS (
           SELECT 1 FROM bonuses WHERE code='club-invite' AND is_active=1 AND amount>0
             AND (valid_from IS NULL OR valid_from<=UTC_TIMESTAMP())
             AND (valid_to IS NULL OR valid_to>UTC_TIMESTAMP())
         ), 'qualified', 'pending'), 0`,
        [
          referredById,
          userId,
          process.env.REAL_MONEY_ENABLED === 'false'
        ]
      );
    }

    const session = await createSession(userId, req, conn);

    await conn.commit();

    res.status(201).json(session);
  } catch (err) {
    await conn.rollback();

    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'Mobile number or invite code already registered.'
      });
    }

    console.error(
      'Registration failed',
      err.code || err.name
    );

    res.status(500).json({
      error: 'Registration failed'
    });
  } finally {
    conn.release();
  }
}));

// LOGIN
router.post('/login', loginLimiter, puzzle.check('login'), safe(async (req, res) => {
  const schema = Joi.object({
    phone: Joi.string()
      .trim()
      .lowercase()
      .pattern(/^(?:[6-9]\d{9}|[a-z][a-z0-9_-]{3,14})$/)
      .required(),
    password: Joi.string().max(64).required()
  });

  const { error, value } = schema.validate(req.body);

  if (error) {
    return res.status(400).json({
      error: error.details[0].message
    });
  }

  const [rows] = await pool.query(
    `SELECT u.id,u.mobile,u.status,
            IF(v.admin_id IS NULL,u.password_hash,a.password_hash) password_hash
       FROM users u
       LEFT JOIN club_viewers v ON v.user_id=u.id
       LEFT JOIN admins a ON a.id=v.admin_id
       LEFT JOIN admin_roles r ON r.id=a.role_id
      WHERE u.mobile=?
        AND (v.admin_id IS NULL OR
          (r.name='club_viewer' AND a.status='active'))`,
    [value.phone]
  );

  if (!rows.length) {
    return res.status(401).json({
      error: 'Invalid credentials'
    });
  }

  const user = rows[0];

  const match = await bcrypt.compare(
    value.password,
    user.password_hash
  );

  if (!match) {
    return res.status(401).json({
      error: 'Invalid credentials'
    });
  }

  if (user.status !== 'active') {
    return res.status(403).json({
      error: 'Account not active'
    });
  }

  const session = await createSession(user.id, req);

  await pool.query(
    'UPDATE users SET last_login_at = NOW() WHERE id = ?',
    [user.id]
  );

  await pool.query(
    `INSERT INTO login_history
      (user_id, mobile, ip_address, user_agent, success)
     VALUES (?, ?, ?, ?, 1)`,
    [
      user.id,
      user.mobile,
      req.ip,
      (req.headers['user-agent'] || '').slice(0, 255)
    ]
  );

  await createLoginNotification(user.id);

  res.json(session);
}));

// ADMIN -> WEBSITE: SINGLE-USE AUTO LOGIN
const websiteCodeLimiter = rateLimit({
  windowMs: 60_000,
  max: 10,
  message: { error: 'Too many auto-login attempts' }
});

router.post(
  '/admin-website-exchange',
  websiteCodeLimiter,
  safe(async (req, res) => {
    res.set('Cache-Control', 'no-store');

    const code = req.body?.code;

    if (
      typeof code !== 'string' ||
      !/^[a-f0-9]{64}$/i.test(code)
    ) {
      return res.status(400).json({
        error: 'Invalid login code'
      });
    }

    const conn = await pool.getConnection();
    let session;
    let userId;

    try {
      await conn.beginTransaction();

      const [[entry]] = await conn.query(
        `SELECT id, admin_id, user_id
         FROM admin_website_login_codes
         WHERE code_hash=?
           AND used_at IS NULL
           AND expires_at > UTC_TIMESTAMP()
         FOR UPDATE`,
        [hashToken(code)]
      );

      if (!entry) {
        await conn.rollback();

        return res.status(401).json({
          error: 'Login code expired or already used'
        });
      }

      const [[linked]] = await conn.query(
        `SELECT u.id, u.status
         FROM admins a
         JOIN admin_roles r ON r.id=a.role_id
         JOIN users u ON u.id=?
         LEFT JOIN club_viewers v
           ON v.admin_id=a.id AND v.user_id=u.id
         LEFT JOIN admin_website_links l
           ON l.admin_id=a.id AND l.user_id=u.id
         WHERE a.id=?
           AND a.status='active'
           AND (
             (r.name='club_viewer' AND v.user_id IS NOT NULL)
             OR
             (r.name<>'club_viewer' AND l.user_id IS NOT NULL)
           )
         LIMIT 1`,
        [entry.user_id, entry.admin_id]
      );

      if (!linked || linked.status !== 'active') {
        await conn.rollback();

        return res.status(403).json({
          error: 'Linked website account is not active'
        });
      }

      await conn.query(
        `UPDATE admin_website_login_codes
         SET used_at=UTC_TIMESTAMP()
         WHERE id=? AND used_at IS NULL`,
        [entry.id]
      );

      userId = linked.id;

      session = await createSession(userId, req, conn);

      await conn.query(
        'UPDATE users SET last_login_at=NOW() WHERE id=?',
        [userId]
      );

      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    await createLoginNotification(userId);

    res.json(session);
  })
);

// REFRESH
router.post('/refresh', safe(async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(400).json({
      error: 'Missing refreshToken'
    });
  }

  let payload;

  try {
    payload = verifyRefresh(refreshToken);
  } catch {
    return res.status(401).json({
      error: 'Invalid refresh token'
    });
  }

  const [rows] = await pool.query(
    `SELECT s.id
     FROM user_sessions s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN club_viewers v ON v.user_id=u.id
     LEFT JOIN admins a ON a.id=v.admin_id
     WHERE s.token_hash = ?
       AND (v.user_id IS NULL OR a.status='active')
       AND s.expires_at > NOW()
       AND s.revoked_at IS NULL
       AND s.user_id=?
       AND u.status = 'active'`,
    [hashToken(refreshToken), payload.sub]
  );

  if (!rows.length) {
    return res.status(401).json({
      error: 'Session not found or expired'
    });
  }

  const newAccess = signAccess({
    sub: payload.sub,
    role: payload.role,
    sid: rows[0].id
  });

  res.json({ accessToken: newAccess });
}));

// LOGOUT
router.post('/logout', requireAuth, safe(async (req, res) => {
  const token = req.body?.refreshToken;

  await pool.query(
    `UPDATE user_sessions
     SET revoked_at = NOW()
     WHERE user_id = ?
       AND (id = ? OR token_hash = ?)`,
    [
      req.user.sub,
      req.user.sid || 0,
      typeof token === 'string' ? hashToken(token) : ''
    ]
  );

  res.json({ message: 'Logged out' });
}));

// FORGOT PASSWORD
router.post('/forgot-password', otpLimiter, safe(async (req, res) => {
  if(process.env.NODE_ENV==='production')return res.status(503).json({error:'SMS delivery is not configured.'});
  const { phone } = req.body;

  if (validatePhone(phone).error) {
    return res.status(400).json({
      error: 'Invalid phone'
    });
  }

  const [rows] = await pool.query(
    'SELECT id FROM users WHERE mobile = ?',
    [phone]
  );

  if (!rows.length) {
    return res.json({
      message: 'OTP sent if account exists'
    });
  }

  const otp = generateOtp();
  saveOtp(`reset_${phone}`, otp);
  await sendOtp(phone, otp);

  res.json({
    message: 'OTP sent if account exists'
  });
}));

// RESET PASSWORD
router.post('/reset-password', safe(async (req, res) => {
  const schema = Joi.object({
    phone: Joi.string().pattern(/^[6-9]\d{9}$/).required(),
    otp: Joi.string().length(6).required(),
    password: Joi.string().min(6).max(64).required()
  });

  const { error, value } = schema.validate(req.body);

  if (error) {
    return res.status(400).json({
      error: error.details[0].message
    });
  }

  const result = verifyOtp(
    `reset_${value.phone}`,
    value.otp
  );

  if (!result.ok) {
    return res.status(400).json({
      error: result.reason
    });
  }

  const hash = await bcrypt.hash(value.password, 10);

  await pool.query(
    `UPDATE users
     SET password_hash = ?
     WHERE mobile = ?`,
    [hash, value.phone]
  );

  await pool.query(
    `UPDATE user_sessions
     SET revoked_at = NOW()
     WHERE user_id = (
       SELECT id FROM users WHERE mobile = ?
     )`,
    [value.phone]
  );

  res.json({
    message: 'Password reset successful'
  });
}));

// CHANGE PASSWORD
router.post('/change-password', requireAuth, safe(async (req, res) => {
  if (req.user.viewer) {
    return res.status(403).json({
      error: 'Ask the account owner to reset this shared login.'
    });
  }

  const schema = Joi.object({
    oldPassword: Joi.string().required(),
    newPassword: Joi.string().min(6).max(64).required()
  });

  const { error, value } = schema.validate(req.body);

  if (error) {
    return res.status(400).json({
      error: error.details[0].message
    });
  }

  const [rows] = await pool.query(
    'SELECT * FROM users WHERE id = ?',
    [req.user.sub]
  );

  if (!rows.length) {
    return res.status(404).json({
      error: 'User not found'
    });
  }

  const match = await bcrypt.compare(
    value.oldPassword,
    rows[0].password_hash
  );

  if (!match) {
    return res.status(400).json({
      error: 'Old password incorrect'
    });
  }

  const hash = await bcrypt.hash(value.newPassword, 10);

  await pool.query(
    `UPDATE users
     SET password_hash = ?
     WHERE id = ?`,
    [hash, req.user.sub]
  );

  await pool.query(
    `UPDATE user_sessions
     SET revoked_at = NOW()
     WHERE user_id = ?
       AND id <> ?`,
    [req.user.sub, req.user.sid || 0]
  );

  res.json({
    message: 'Password changed'
  });
}));

// ME
router.get('/me', requireAuth, safe(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT
       u.id,
       u.public_id,
       u.last_login_at,
       u.mobile,
       u.nickname,
       u.avatar_url,
       COALESCE(c.code,u.referral_code) AS referral_code,
       u.status,
       u.created_at,
       IF(v.user_id IS NULL,w.balance,w.bonus_balance) AS balance,
       IF(v.user_id IS NULL,w.bonus_balance,0) AS bonus_balance,
       (SELECT COALESCE(SUM(l.amount),0) FROM wallet_ledger l WHERE l.user_id=u.id
         AND l.bucket='main' AND l.type='bet' AND l.direction='debit' AND l.idempotency_key LIKE 'lottery:bet:%') AS vip_exp,
       v.user_id IS NOT NULL AS demo
     FROM users u
     LEFT JOIN club_invite_codes c ON c.user_id=u.id
     LEFT JOIN club_viewers v ON v.user_id=u.id
     LEFT JOIN wallets w ON w.user_id = u.id
     WHERE u.id = ?`,
    [req.user.sub]
  );

  if (!rows.length) {
    return res.status(404).json({
      error: 'Not found'
    });
  }

  rows[0].vip_level = rows[0].demo || process.env.REAL_MONEY_ENABLED !== 'true' ? 0
    : require('../../services/vip').tierFor(rows[0].vip_exp).id;
  res.json(rows[0]);
}));

module.exports = router;
