
const express = require('express');
const pool = require('../../config/db');

const router = express.Router();

const asyncHandler = handler => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

function parseMessage(value) {
  if (!value) return '';
  if (typeof value === 'object') {
    return String(value.body || value.message || '');
  }

  try {
    const parsed = JSON.parse(value);
    if (typeof parsed === 'string') return parsed;
    return String(parsed?.body || parsed?.message || '');
  } catch {
    return String(value);
  }
}

function getPagination(req) {
  const page = Math.max(
    1,
    Math.min(100000, Number.parseInt(req.query.page, 10) || 1)
  );
  const limit = Math.max(
    1,
    Math.min(100, Number.parseInt(req.query.limit, 10) || 50)
  );
  return { page, limit, offset: (page - 1) * limit };
}

function validId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function requireManage(req, res, next) {
  if (req.admin?.readOnly) {
    return res.status(403).json({
      error: 'Viewer account is read-only'
    });
  }

  if (
    !req.permissions?.includes('*') &&
    !req.permissions?.includes('users.manage')
  ) {
    return res.status(403).json({
      error: 'Permission denied'
    });
  }

  next();
}

// ==========================================
// CUSTOMER SERVICE — EXISTING
// ==========================================

router.get('/tickets', asyncHandler(async (req, res) => {
  const { page, limit, offset } = getPagination(req);

  const [rows] = await pool.query(
    `SELECT
       t.id,
       t.actor_id AS user_id,
       u.public_id,
       u.nickname,
       t.new_value,
       t.created_at,
       CASE WHEN EXISTS (
         SELECT 1 FROM audit_logs r
         WHERE r.action = 'ticket.reply'
           AND r.entity_id = t.id
       ) THEN 'resolved' ELSE 'open' END AS status
     FROM audit_logs t
     LEFT JOIN users u ON u.id = t.actor_id
     WHERE t.action = 'club.support'
       AND t.actor_type = 'user'
     ORDER BY t.id DESC
     LIMIT ? OFFSET ?`,
    [limit, offset]
  );

  const [[countRow]] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM audit_logs
     WHERE action = 'club.support'
       AND actor_type = 'user'`
  );

  const tickets = rows.map(row => ({
    id: row.id,
    user_id: row.user_id,
    public_id: row.public_id || null,
    name: row.nickname || 'Member',
    subject: 'Customer Support Request',
    message: parseMessage(row.new_value),
    status: row.status,
    created_at: row.created_at
  }));

  res.json({
    success: true,
    tickets,
    total: Number(countRow.total),
    page,
    limit,
    totalPages: Math.ceil(Number(countRow.total) / limit)
  });
}));

// ==========================================
// USERS FEEDBACK — EXISTING
// ==========================================

router.get('/feedback', asyncHandler(async (req, res) => {
  const { page, limit, offset } = getPagination(req);
  const status = String(req.query.status || 'all').toLowerCase();

  if (!['all', 'pending', 'reviewed', 'resolved'].includes(status)) {
    return res.status(400).json({
      error: 'Invalid feedback status'
    });
  }

  const where = status === 'all' ? '' : 'WHERE f.status = ?';
  const params = status === 'all' ? [] : [status];

  const [rows] = await pool.query(
    `SELECT
       f.id, f.user_id, u.public_id, u.nickname,
       f.category, f.subject, f.message, f.rating,
       f.status, f.admin_reply, f.replied_at,
       f.created_at, f.updated_at
     FROM user_feedback f
     LEFT JOIN users u ON u.id = f.user_id
     ${where}
     ORDER BY f.id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  const [[countRow]] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM user_feedback f ${where}`,
    params
  );

  const feedback = rows.map(row => ({
    id: row.id,
    user_id: row.user_id,
    public_id: row.public_id || null,
    name: row.nickname || 'Member',
    category: row.category,
    subject: row.subject,
    message: row.message,
    rating: row.rating,
    status: row.status,
    admin_reply: row.admin_reply,
    replied_at: row.replied_at,
    created_at: row.created_at,
    updated_at: row.updated_at
  }));

  res.set('Cache-Control', 'no-store').json({
    success: true,
    feedback,
    total: Number(countRow.total),
    page,
    limit,
    totalPages: Math.ceil(Number(countRow.total) / limit)
  });
}));

router.get('/feedback/:id', asyncHandler(async (req, res) => {
  const id = validId(req.params.id);

  if (!id) {
    return res.status(400).json({
      error: 'Invalid feedback ID'
    });
  }

  const [[feedback]] = await pool.query(
    `SELECT f.*, u.public_id, u.nickname
     FROM user_feedback f
     LEFT JOIN users u ON u.id = f.user_id
     WHERE f.id = ?`,
    [id]
  );

  if (!feedback) {
    return res.status(404).json({
      error: 'Feedback not found'
    });
  }

  res.set('Cache-Control', 'no-store').json({
    success: true,
    feedback
  });
}));

router.patch(
  '/feedback/:id',
  requireManage,
  asyncHandler(async (req, res) => {
    const id = validId(req.params.id);

    if (!id) {
      return res.status(400).json({
        error: 'Invalid feedback ID'
      });
    }

    const body = req.body || {};
    const hasStatus = Object.prototype.hasOwnProperty.call(
      body, 'status'
    );
    const hasReply = Object.prototype.hasOwnProperty.call(
      body, 'admin_reply'
    );

    if (!hasStatus && !hasReply) {
      return res.status(400).json({
        error: 'Status or admin_reply required'
      });
    }

    const status = hasStatus ? String(body.status) : null;

    if (
      hasStatus &&
      !['pending', 'reviewed', 'resolved'].includes(status)
    ) {
      return res.status(400).json({
        error: 'Invalid feedback status'
      });
    }

    if (hasReply && typeof body.admin_reply !== 'string') {
      return res.status(400).json({
        error: 'Reply must be text'
      });
    }

    const reply = hasReply ? body.admin_reply.trim() : null;

    if (hasReply && reply.length > 5000) {
      return res.status(400).json({
        error: 'Reply cannot exceed 5000 characters'
      });
    }

    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      const [[existing]] = await connection.query(
        `SELECT id, status, admin_reply
         FROM user_feedback
         WHERE id = ?
         FOR UPDATE`,
        [id]
      );

      if (!existing) {
        await connection.rollback();
        return res.status(404).json({
          error: 'Feedback not found'
        });
      }

      const nextStatus = hasStatus ? status : existing.status;
      const nextReply = hasReply
        ? reply || null
        : existing.admin_reply;

      await connection.query(
        `UPDATE user_feedback
         SET status = ?,
             admin_reply = ?,
             replied_by = CASE
               WHEN ? = 1 THEN ?
               ELSE replied_by
             END,
             replied_at = CASE
               WHEN ? = 1 THEN
                 CASE
                   WHEN ? IS NULL THEN NULL
                   ELSE UTC_TIMESTAMP()
                 END
               ELSE replied_at
             END
         WHERE id = ?`,
        [
          nextStatus,
          nextReply,
          hasReply ? 1 : 0,
          req.admin.id,
          hasReply ? 1 : 0,
          nextReply,
          id
        ]
      );

      await connection.query(
        `INSERT INTO audit_logs
           (actor_type, actor_id, action, entity_type,
            entity_id, old_value, new_value, ip_address)
         VALUES
           ('admin', ?, 'feedback.update',
            'feedback', ?, ?, ?, ?)`,
        [
          req.admin.id,
          id,
          JSON.stringify({
            status: existing.status,
            admin_reply: existing.admin_reply
          }),
          JSON.stringify({
            status: nextStatus,
            admin_reply: nextReply
          }),
          req.ip
        ]
      );

      await connection.commit();

      const [[updated]] = await pool.query(
        `SELECT id, user_id, category, subject,
                message, rating, status, admin_reply,
                replied_at, created_at, updated_at
         FROM user_feedback
         WHERE id = ?`,
        [id]
      );

      return res.json({
        success: true,
        message: 'Feedback updated successfully',
        feedback: updated
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  })
);

// ==========================================
// TELEGRAM / WEBSITE SETTINGS
// ==========================================

function normalizeSupportUrl(value, type) {
  if (typeof value !== 'string') return null;

  let input = value.trim();

  if (!input) return '';

  if (type === 'telegram' && input.startsWith('@')) {
    input = `https://t.me/${input.slice(1)}`;
  } else if (
    type === 'telegram' &&
    !input.includes('://') &&
    !input.includes('/') &&
    !input.includes('.')
  ) {
    input = `https://t.me/${input}`;
  }

  try {
    const parsed = new URL(input);

    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return null;
    }

    if (parsed.username || parsed.password) return null;

    if (type === 'telegram') {
      if (
        !['t.me', 'telegram.me', 'www.t.me', 'www.telegram.me']
          .includes(parsed.hostname.toLowerCase())
      ) {
        return null;
      }

      if (!parsed.pathname || parsed.pathname === '/') {
        return null;
      }
    }

    if (parsed.href.length > 2048) return null;

    return parsed.href;
  } catch {
    return null;
  }
}

// GET /api/admin/support/settings
router.get('/settings', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT setting_key, setting_value
     FROM support_settings
     WHERE setting_key IN ('telegram_url', 'website_url')`
  );

  const settings = {
    telegram_url: '',
    website_url: ''
  };

  for (const row of rows) {
    settings[row.setting_key] = row.setting_value || '';
  }

  res.json({ success: true, settings });
}));

// PUT /api/admin/support/settings
router.put(
  '/settings',
  requireManage,
  asyncHandler(async (req, res) => {
    const body = req.body || {};

    const allowed = ['telegram_url', 'website_url'];
    const keys = allowed.filter(key =>
      Object.prototype.hasOwnProperty.call(body, key)
    );

    if (!keys.length) {
      return res.status(400).json({
        error: 'Telegram or website URL required'
      });
    }

    const updates = {};

    for (const key of keys) {
      const normalized = normalizeSupportUrl(
        body[key],
        key === 'telegram_url' ? 'telegram' : 'website'
      );

      if (normalized === null) {
        return res.status(400).json({
          error: `Invalid ${key}. Use a valid HTTP/HTTPS URL.`
        });
      }

      updates[key] = normalized;
    }

    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      for (const [key, value] of Object.entries(updates)) {
        await connection.query(
          `INSERT INTO support_settings
             (setting_key, setting_value, updated_by)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE
             setting_value = VALUES(setting_value),
             updated_by = VALUES(updated_by)`,
          [key, value, req.admin.id]
        );
      }

      await connection.query(
        `INSERT INTO audit_logs
           (actor_type, actor_id, action,
            old_value, new_value, ip_address)
         VALUES ('admin', ?, 'support.settings.update',
                 NULL, ?, ?)`,
        [req.admin.id, JSON.stringify(updates), req.ip]
      );

      await connection.commit();

      res.json({
        success: true,
        message: 'Support settings saved',
        settings: updates
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  })
);

// ==========================================
// LIVE CHAT — ADMIN
// ==========================================

// GET /api/admin/support/chats
router.get('/chats', asyncHandler(async (req, res) => {
  const { page, limit, offset } = getPagination(req);
  const status = String(req.query.status || 'all').toLowerCase();

  if (!['all', 'open', 'closed'].includes(status)) {
    return res.status(400).json({
      error: 'Invalid chat status'
    });
  }

  const where = status === 'all' ? '' : 'WHERE c.status = ?';
  const params = status === 'all' ? [] : [status];

  const [chats] = await pool.query(
    `SELECT
       c.id,
       c.user_id,
       u.public_id,
       u.nickname,
       c.status,
       c.created_at,
       c.updated_at,
       (SELECT COUNT(*)
        FROM support_chat_messages m
        WHERE m.chat_id = c.id) AS message_count,
       (SELECT m.message
        FROM support_chat_messages m
        WHERE m.chat_id = c.id
        ORDER BY m.id DESC
        LIMIT 1) AS last_message
     FROM support_chats c
     LEFT JOIN users u ON u.id = c.user_id
     ${where}
     ORDER BY c.updated_at DESC, c.id DESC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  const [[count]] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM support_chats c ${where}`,
    params
  );

  res.json({
    success: true,
    chats: chats.map(chat => ({
      ...chat,
      name: chat.nickname || 'Member',
      message: chat.last_message || '',
      message_count: Number(chat.message_count)
    })),
    total: Number(count.total),
    page,
    limit,
    totalPages: Math.ceil(Number(count.total) / limit)
  });
}));

// GET /api/admin/support/chats/:id
router.get('/chats/:id', asyncHandler(async (req, res) => {
  const id = validId(req.params.id);

  if (!id) {
    return res.status(400).json({
      error: 'Invalid chat ID'
    });
  }

  const [[chat]] = await pool.query(
    `SELECT c.*, u.public_id, u.nickname
     FROM support_chats c
     LEFT JOIN users u ON u.id = c.user_id
     WHERE c.id = ?`,
    [id]
  );

  if (!chat) {
    return res.status(404).json({
      error: 'Chat not found'
    });
  }

  const [messages] = await pool.query(
    `SELECT id, chat_id, sender_type,
            sender_id, message, created_at
     FROM support_chat_messages
     WHERE chat_id = ?
     ORDER BY id DESC
     LIMIT 200`,
    [id]
  );

  res.json({
    success: true,
    chat,
    messages: messages.reverse()
  });
}));

// POST /api/admin/support/chats/:id/messages
router.post(
  '/chats/:id/messages',
  requireManage,
  asyncHandler(async (req, res) => {
    const id = validId(req.params.id);
    const message = req.body?.message;

    if (!id) {
      return res.status(400).json({
        error: 'Invalid chat ID'
      });
    }

    if (
      typeof message !== 'string' ||
      !message.trim() ||
      message.trim().length > 5000
    ) {
      return res.status(400).json({
        error: 'Message must contain 1–5000 characters'
      });
    }

    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      const [[chat]] = await connection.query(
        `SELECT id, status
         FROM support_chats
         WHERE id = ?
         FOR UPDATE`,
        [id]
      );

      if (!chat) {
        await connection.rollback();
        return res.status(404).json({
          error: 'Chat not found'
        });
      }

      if (chat.status !== 'open') {
        await connection.rollback();
        return res.status(409).json({
          error: 'Reopen this chat before replying'
        });
      }

      const [result] = await connection.query(
        `INSERT INTO support_chat_messages
           (chat_id, sender_type, sender_id, message)
         VALUES (?, 'admin', ?, ?)`,
        [id, req.admin.id, message.trim()]
      );

      await connection.query(
        `UPDATE support_chats
         SET updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [id]
      );

      await connection.commit();

      res.status(201).json({
        success: true,
        message: {
          id: result.insertId,
          chat_id: id,
          sender_type: 'admin',
          sender_id: req.admin.id,
          message: message.trim()
        }
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  })
);

// PATCH /api/admin/support/chats/:id
router.patch(
  '/chats/:id',
  requireManage,
  asyncHandler(async (req, res) => {
    const id = validId(req.params.id);
    const status = req.body?.status;

    if (!id) {
      return res.status(400).json({
        error: 'Invalid chat ID'
      });
    }

    if (!['open', 'closed'].includes(status)) {
      return res.status(400).json({
        error: 'Invalid chat status'
      });
    }

    const [result] = await pool.query(
      `UPDATE support_chats
       SET status = ?
       WHERE id = ?`,
      [status, id]
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        error: 'Chat not found'
      });
    }

    res.json({
      success: true,
      id,
      status
    });
  })
);

module.exports = router;
