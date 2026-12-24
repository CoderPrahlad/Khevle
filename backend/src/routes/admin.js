
const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');

const router = express.Router();
router.use(['/content','/studio','/support'], require('../../services/publicRead').invalidateAfterWrite);
const pool = require('../../config/db');
const { transaction } = require('../../services/club');

const SECRET = `${process.env.JWT_ACCESS_SECRET}:admin`;

const safe = fn => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const loginLimiter = require('../../services/requestLimits').login('email',5);

async function findAdmin(where, value) {
  const [[admin]] = await pool.query(
    `SELECT a.id, a.name, a.email,
            a.password_hash, a.status, a.session_version,
            r.name AS role
     FROM admins a
     JOIN admin_roles r ON r.id = a.role_id
     WHERE ${where} = ?`,
    [value]
  );

  return admin;
}

const publicAdmin = ({ id, name, email, role }) => ({
  id,
  name,
  email,
  role
});

const requireAdminAuth = safe(async (req, res, next) => {
  const cookie =
    req.get('X-Admin-Panel') === '1' &&
    req.headers.cookie?.match(/(?:^|; *)clubStaff=([^;]+)/)?.[1];

  const token = (req.headers.authorization || cookie || '')
    .replace(/^Bearer /, '');

  let payload;

  try {
    payload = jwt.verify(token, SECRET, {
      algorithms: ['HS256']
    });
  } catch {
    return res.status(401).json({
      error: 'Invalid or expired token'
    });
  }

  if (!payload.sid) return res.status(401).json({error:'Sign in again'});
  // Resolve the session, active account and current permissions in one round trip.
  const [access] = await pool.query(
    `SELECT a.id, a.name, a.email, a.session_version, r.name AS role, s.id AS sid, p.permission
     FROM admin_sessions s
     JOIN admins a ON a.id=s.admin_id AND a.session_version=s.version
     JOIN admin_roles r ON r.id=a.role_id
     LEFT JOIN admin_permissions p ON p.role_id=r.id
     WHERE s.id=? AND a.id=? AND a.status='active' AND s.expires_at>UTC_TIMESTAMP()`,
    [payload.sid, payload.sub]
  );
  const admin = access[0];
  if (!admin || (payload.version || 0) !== admin.session_version) {
    return res.status(401).json({error:'Session expired'});
  }
  req.sid = admin.sid;

  // Viewers can read permitted admin data only.
  // Exception: logout and their own website auto-login.
  if (admin.role === 'club_viewer') {
    if (
      !['GET', 'HEAD'].includes(req.method) &&
      !['/logout', '/website-auto-login'].includes(req.route?.path)
    ) {
      return res.status(403).json({
        error: 'This account has read-only admin access.'
      });
    }

    req.permissions = [
      'reports.view',
      'users.view',
      'records.view',
      'withdrawals.view',
      'audit.view'
    ];

    req.admin = {
      ...publicAdmin(admin),
      permissions: req.permissions,
      readOnly: true
    };

    return next();
  }

  req.permissions = access.map(row => row.permission).filter(Boolean);

  req.admin = {
    ...publicAdmin(admin),
    permissions: req.permissions
  };

  next();
});

const cookieOptions = {
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production',
  path: '/api/admin'
};

// ADMIN LOGIN
router.post('/login', loginLimiter, safe(async (req, res) => {
  const { email, password } = req.body || {};

  if (
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    !password ||
    !email.trim() ||
    email.length > 190 ||
    password.length > 256
  ) {
    return res.status(400).json({
      error: 'Email or viewer ID and password required'
    });
  }

  let admin = await findAdmin(
    'a.email',
    email.trim().toLowerCase()
  );

  // Existing email and linked viewer IDs have precedence.
  if (!admin && !email.includes('@')) {
    const [matches] = await pool.query(
      `SELECT a.id
       FROM admins a
       JOIN admin_roles r ON r.id=a.role_id
       WHERE a.name=?
         AND r.name<>'club_viewer'
       LIMIT 2`,
      [email.trim()]
    );

    if (matches.length === 1) {
      admin = await findAdmin('a.id', matches[0].id);
    }
  }

  const ok =
    admin &&
    admin.status === 'active' &&
    await bcrypt.compare(password, admin.password_hash);

  await pool.query(
    `INSERT INTO audit_logs
       (actor_type, actor_id, action, ip_address)
     VALUES ('admin', ?, ?, ?)`,
    [
      admin ? admin.id : null,
      ok ? 'admin.login' : 'admin.login_failed',
      req.ip
    ]
  );

  if (!ok) {
    return res.status(401).json({
      error: 'Invalid credentials'
    });
  }

  const sid = crypto.randomUUID();

  const remember =
    req.body.remember === true &&
    req.get('X-Admin-Panel') === '1';

  const hours = remember ? 168 : 8;

  await transaction(async db => {
    await db.query(
      'UPDATE admins SET last_login_at=UTC_TIMESTAMP() WHERE id=?',
      [admin.id]
    );

    await db.query(
      `DELETE FROM admin_sessions
       WHERE admin_id=?
         AND expires_at<=UTC_TIMESTAMP()`,
      [admin.id]
    );

    await db.query(
      `INSERT INTO admin_sessions
         (id,admin_id,version,expires_at,device)
       VALUES
         (?,?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL ? HOUR),?)`,
      [
        sid,
        admin.id,
        admin.session_version,
        hours,
        (req.get('user-agent') || '').slice(0, 180)
      ]
    );
  });

  const token = jwt.sign(
    {
      sub: admin.id,
      version: admin.session_version,
      sid
    },
    SECRET,
    { expiresIn: hours + 'h' }
  );

  if (remember) {
    res.cookie('clubStaff', token, {
      ...cookieOptions,
      maxAge: hours * 3600000
    });
  } else {
    res.clearCookie('clubStaff', cookieOptions);
  }

  res.json({
    token: remember ? undefined : token,
    admin: publicAdmin(admin)
  });
}));

// ADMIN -> WEBSITE: CREATE ONE-TIME LOGIN CODE
const websiteLoginLimiter = rateLimit({
  windowMs: 60_000,
  max: 5,
  message: { error: 'Too many website login requests' }
});

router.post(
  '/website-auto-login',
  websiteLoginLimiter,
  requireAdminAuth,
  safe(async (req, res) => {
    res.set('Cache-Control', 'no-store');

    const adminId = req.admin.id;
    const isViewer = req.admin.role === 'club_viewer';

    const [[linked]] = await pool.query(
      isViewer
        ? `SELECT u.id AS user_id
           FROM club_viewers v
           JOIN users u ON u.id=v.user_id
           WHERE v.admin_id=?
             AND u.status='active'
           LIMIT 1`
        : `SELECT u.id AS user_id
           FROM admin_website_links l
           JOIN users u ON u.id=l.user_id
           WHERE l.admin_id=?
             AND u.status='active'
           LIMIT 1`,
      [adminId]
    );

    if (!linked) {
      return res.status(409).json({
        error: 'Website User ID linked nahi hai. Pehle account link karein.'
      });
    }

    const code = crypto.randomBytes(32).toString('hex');

    const codeHash = crypto
      .createHash('sha256')
      .update(code)
      .digest('hex');

    await pool.query(
      `INSERT INTO admin_website_login_codes
        (code_hash, admin_id, user_id, expires_at)
       VALUES (?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 60 SECOND))`,
      [codeHash, adminId, linked.user_id]
    );

    await pool.query(
      `INSERT INTO audit_logs
        (actor_type, actor_id, action, ip_address)
       VALUES ('admin', ?, 'admin.website_auto_login', ?)`,
      [adminId, req.ip]
    );

    res.json({
      code,
      expiresIn: 60
    });
  })
);

// ADMIN LOTTERY
router.use(
  '/lottery',
  requireAdminAuth,
  require('./lottery').admin
);

// ADMIN LOGOUT
router.post(
  '/logout',
  requireAdminAuth,
  safe(async (req, res) => {
    await transaction(async db => {
      await db.query(
        'DELETE FROM admin_sessions WHERE id=?',
        [req.sid]
      );

      await db.query(
        `INSERT INTO audit_logs
           (actor_type,actor_id,action)
         VALUES ('admin',?,'admin.logout')`,
        [req.admin.id]
      );
    });

    res.clearCookie('clubStaff', cookieOptions);
    res.json({ ok: true });
  })
);

// TRC20
const preview = require('./usdtPreview');

router.get(
  '/trc20',
  requireAdminAuth,
  preview.admin
);

router.put(
  '/trc20',
  requireAdminAuth,
  preview.save
);

// ANDROID APK
const apk = require('./apk');

router.get(
  '/apk',
  requireAdminAuth,
  apk.info
);

router.put(
  '/apk',
  requireAdminAuth,
  apk.publish
);

// ADMIN PROFILE
router.use(
  '/profile',
  requireAdminAuth,
  require('./adminProfile')
);

// TEST ROUNDS
router.use(
  '/test-rounds',
  requireAdminAuth,
  require('./testRounds')
);

// CURRENT ADMIN
router.get('/me', requireAdminAuth, (req, res) => {
  res.json(req.admin);
});

// PERMISSION CHECK
const can = permission => (req, res, next) => {
  if (
    (req.admin.readOnly && ['GET', 'HEAD'].includes(req.method)) ||
    req.permissions.includes('*') ||
    req.permissions.includes(permission)
  ) {
    return next();
  }

  res.status(403).json({
    error: 'Permission denied'
  });
};

// GAME STUDIO
router.use(
  '/studio',
  requireAdminAuth,
  require('./studio').studio(can)
);

// OPERATIONS
router.use(
  '/operations',
  requireAdminAuth,
  require('./operations')(can)
);

// CUSTOMER SUPPORT
// New: Connect Support.jsx to the admin API.
// All support data requires a valid admin session.
// users.view permission is required for support records.
router.use(
  '/support',
  requireAdminAuth,
  can('users.view'),
  require('./supportRoutes')
);

// ADMIN CONTENT
router.use(
  '/content',
  requireAdminAuth,
  require('./content')(can)
);

// ADMIN USERS
router.get(
  '/users',
  requireAdminAuth,
  can('users.view'),
  safe(async (req, res) => {
    const page = Math.min(
      Math.max(parseInt(req.query.page, 10) || 1, 1),
      100000
    );

    const limit = 20;

    const search = String(req.query.search || '')
      .trim()
      .slice(0, 50);

    let where = search
      ? `WHERE (u.mobile LIKE ?
         OR u.public_id LIKE ?
         OR u.nickname LIKE ?)`
      : '';

    const params = search
      ? Array(3).fill(`%${search}%`)
      : [];

    where +=
      (where ? ' AND ' : 'WHERE ') +
      "u.status<>'closed'";

    if (['blocked', 'active'].includes(req.query.status)) {
      where +=
        (where ? ' AND ' : 'WHERE ') +
        'u.status=?';

      params.push(req.query.status);
    }

    const [users] = await pool.query(
      `SELECT
         u.id,
         u.public_id,
         u.mobile,
         u.nickname,
         u.status,
         u.block_reason,
         u.created_at,
         w.balance AS wallet_balance,
         v.admin_id AS viewer_id
       FROM users u
       LEFT JOIN wallets w ON w.user_id=u.id
       LEFT JOIN club_viewers v ON v.user_id=u.id
       ${where}
       ORDER BY u.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, (page - 1) * limit]
    );

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM users u ${where}`,
      params
    );

    res.json({
      users,
      page,
      limit,
      total
    });
  })
);

// USER STATUS
router.patch(
  '/users/:id/status',
  requireAdminAuth,
  can('users.manage'),
  safe(async (req, res) => {
    const { status } = req.body || {};

    const reason = String(req.body?.reason || '')
      .trim()
      .slice(0, 255);

    if (!['active', 'blocked'].includes(status)) {
      return res.status(400).json({
        error: 'Invalid status'
      });
    }

    if (status === 'blocked' && !reason) {
      return res.status(400).json({
        error: 'Block karne ka reason likhein'
      });
    }

    const [[user]] = await pool.query(
      'SELECT id, status FROM users WHERE id=?',
      [req.params.id]
    );

    if (!user) {
      return res.status(404).json({
        error: 'User nahi mila'
      });
    }

    if (!['active', 'blocked'].includes(user.status)) {
      return res.status(409).json({
        error: `Account ${user.status} hai`
      });
    }

    await transaction(async db => {
      await db.query(
        `UPDATE users
         SET status=?, block_reason=?
         WHERE id=?
           AND status IN ('active','blocked')`,
        [
          status,
          status === 'blocked' ? reason : null,
          user.id
        ]
      );

      if (status === 'blocked') {
        await db.query(
          `UPDATE user_sessions
           SET revoked_at=NOW()
           WHERE user_id=?
             AND revoked_at IS NULL`,
          [user.id]
        );
      }

      await db.query(
        `INSERT INTO audit_logs
           (actor_type, actor_id, action,
            entity_type, entity_id,
            old_value, new_value, ip_address)
         VALUES
           ('admin', ?, 'user.status',
            'user', ?, ?, ?, ?)`,
        [
          req.admin.id,
          user.id,
          JSON.stringify({ status: user.status }),
          JSON.stringify({ status, reason }),
          req.ip
        ]
      );
    });

    res.json({
      id: user.id,
      status
    });
  })
);

// LEGACY WALLET TRANSACTIONS (READ ONLY)
router.get(
  '/users/:id/transactions',
  requireAdminAuth,
  can('users.view'),
  safe(async (req, res) => {
    const [transactions] = await pool.query(
      `SELECT
         txn_id,
         type,
         direction,
         amount,
         balance_after,
         note,
         admin_id,
         created_at
       FROM wallet_ledger
       WHERE user_id=?
       ORDER BY id DESC
       LIMIT 50`,
      [req.params.id]
    );

    res.json({ transactions });
  })
);

// LEGACY DEMO COIN ACTIONS DISABLED
router.post(
  '/users/:id/coins',
  requireAdminAuth,
  (req, res) => {
    res.status(410).json({
      error: 'Demo coin adjustments have been retired.',
      code: 'DEMO_COINS_RETIRED'
    });
  }
);

router.get(
  '/coin-requests',
  requireAdminAuth,
  (req, res) => {
    res.json({ requests: [] });
  }
);

router.patch(
  '/coin-requests/:id',
  requireAdminAuth,
  (req, res) => {
    res.status(410).json({
      error: 'Demo coin requests have been retired.',
      code: 'DEMO_COINS_RETIRED'
    });
  }
);

// MANUAL PAYMENT SETTINGS
router.use(
  '/payment-settings',
  requireAdminAuth,
  require('./paymentSettings')(requireAdminAuth, can)
);

// MANUAL UPI DEPOSIT APPROVAL

// Keep records separate from payment review.
// Details require an explicit review request and an authorized role.
router.get(
  '/withdrawals',
  requireAdminAuth,
  can('withdrawals.view'),
  safe(async (req, res) => {
    const status = String(
      req.query.status || 'all'
    ).toLowerCase();

    if (
      ![
        'pending',
        'processing',
        'approved',
        'rejected',
        'completed',
        'all'
      ].includes(status)
    ) {
      return res.status(400).json({
        error: 'Invalid withdrawal status'
      });
    }

    const page = Math.max(
      1,
      Math.min(
        100000,
        parseInt(req.query.page, 10) || 1
      )
    );

    const q = String(req.query.q || '')
      .trim()
      .replace(/^#/, '')
      .slice(0, 60);

    const filters = [];
    const values = [];

    if (status !== 'all') {
      filters.push('w.status = ?');
      values.push(status);
    }

    if (q) {
      filters.push(
        '(LOCATE(?, u.public_id) > 0 OR w.id = ? OR LOCATE(?, l.txn_id) > 0)'
      );

      values.push(
        q,
        /^\d+$/.test(q) ? q : 0,
        q
      );
    }

    const from = `
      FROM withdrawal_requests w
      LEFT JOIN users u ON u.id = w.user_id
      LEFT JOIN wallet_ledger l
        ON l.idempotency_key = CONCAT('withdraw:req:', w.id)
       AND l.user_id = w.user_id
      ${filters.length
        ? 'WHERE ' + filters.join(' AND ')
        : ''}
    `;

    const [[{ total }]] = await pool.query(
      'SELECT COUNT(*) AS total ' + from,
      values
    );

    const manage =
      req.query.manage === '1' &&
      (
        req.admin.readOnly ||
        req.permissions.includes('*') ||
        req.permissions.includes('withdrawals.manage')
      );

    const details = manage
      ? `, w.user_id, u.nickname, u.mobile,
           w.upi_id, w.account_holder,
           w.account_number, w.ifsc_code,
           w.trc20_address, w.usdt_amount,
           w.admin_note,
           COALESCE(
            (
               SELECT m.payment_reference
               FROM manual_withdrawal_confirmations m
               WHERE m.withdrawal_request_id=w.id
                 AND m.user_id=w.user_id
                 AND m.amount=w.amount
            ),
            (
               SELECT p.gateway_txn_id
               FROM withdrawals p
               WHERE p.hold_ledger_txn_id=l.txn_id
                 AND p.user_id=w.user_id
                 AND p.amount=w.amount
                 AND p.status='paid'
               LIMIT 1
            )
           ) AS payment_reference`
      : '';

    const [withdrawals] = await pool.query(
      `SELECT
         w.id,
         u.public_id,
         w.amount,
         w.method,
         w.status,
         w.created_at,
         w.reviewed_at,
         l.txn_id
         ${details}
       ${from}
       ORDER BY w.id DESC
       LIMIT 20 OFFSET ?`,
      [...values, (page - 1) * 20]
    );

    res.set('Cache-Control', 'no-store').json({
      withdrawals,
      total,
      page
    });
  })
);

// DEPOSIT SCREENSHOT
router.get(
  '/deposits/:id/proof',
  requireAdminAuth,
  can('records.review'),
  preview.proof
);

// GET /api/admin/deposits?status=pending
router.get(
  '/deposits',
  requireAdminAuth,
  can('records.view'),
  safe(async (req, res) => {
    const status = String(
      req.query.status || 'pending'
    ).toLowerCase();

    if (
      ![
        'pending',
        'approved',
        'rejected',
        'all'
      ].includes(status)
    ) {
      return res.status(400).json({
        error: 'Invalid deposit status'
      });
    }

    const page = Math.max(
      1,
      Math.min(
        100000,
        parseInt(req.query.page, 10) || 1
      )
    );

    const q = String(req.query.q || '')
      .trim()
      .slice(0, 64);

    const args = [];
    const conditions = [];

    if (status !== 'all') {
      conditions.push('p.status=?');
      args.push(status);
    }

    if (q) {
      conditions.push(
        '(u.public_id LIKE ? OR p.utr LIKE ?)'
      );

      args.push(
        '%' + q + '%',
        '%' + q + '%'
      );
    }

    const where = conditions.length
      ? 'WHERE ' + conditions.join(' AND ')
      : '';

    const [deposits] = await pool.query(
      `SELECT
         p.id,
         p.user_id,
         u.public_id,
         u.mobile,
         u.nickname,
         p.amount,
         p.utr,
         r.quantity AS usdt,
         r.address,
         p.status,
         p.created_at,
         p.reviewed_at
       FROM manual_payment_requests p
       LEFT JOIN trc20_receipts r
         ON r.request_id=p.id
       JOIN users u
         ON u.id=p.user_id
       ${where}
       ORDER BY p.id DESC
       LIMIT 20 OFFSET ?`,
      [...args, (page - 1) * 20]
    );

    const [[counts]] = await pool.query(
      `SELECT
         COUNT(*) AS total,
         COALESCE(SUM(status='pending'),0) AS pending,
         COALESCE(SUM(status='approved'),0) AS approved,
         COALESCE(SUM(status='rejected'),0) AS rejected
       FROM manual_payment_requests`
    );

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) total
       FROM manual_payment_requests p
       JOIN users u ON u.id=p.user_id
       ${where}`,
      args
    );

    res.json({
      deposits,
      page,
      total,
      counts
    });
  })
);

// PAYMENT REVIEWS
router.use(
  require('./paymentReviews')(requireAdminAuth, can)
);

module.exports = router;
