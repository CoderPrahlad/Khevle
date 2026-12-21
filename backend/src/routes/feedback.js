
const express = require('express');
const pool = require('../../config/db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const safe = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

// All feedback endpoints require a valid user session.
router.use(requireAuth);

// Viewer accounts cannot submit or manage feedback.
router.use((req, res, next) => {
  if (req.user.viewer) {
    return res.status(403).json({
      error: 'Viewer accounts cannot use feedback.'
    });
  }

  next();
});

function getUserId(req) {
  const id = Number(req.user.sub);

  return Number.isSafeInteger(id) && id > 0
    ? id
    : null;
}

// ==========================================
// SUBMIT USER FEEDBACK
// POST /api/feedback
// ==========================================

router.post(
  '/',
  safe(async (req, res) => {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        error: 'Invalid user session'
      });
    }

    const {
      category = 'general',
      subject,
      message,
      rating
    } = req.body || {};

    if (
      typeof subject !== 'string' ||
      typeof message !== 'string'
    ) {
      return res.status(400).json({
        error: 'Subject and message are required'
      });
    }

    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();

    if (
      cleanSubject.length < 3 ||
      cleanSubject.length > 200
    ) {
      return res.status(400).json({
        error: 'Subject must be 3 to 200 characters'
      });
    }

    if (
      cleanMessage.length < 5 ||
      cleanMessage.length > 5000
    ) {
      return res.status(400).json({
        error: 'Message must be 5 to 5000 characters'
      });
    }

    const allowedCategories = [
      'general',
      'complaint',
      'suggestion',
      'bug',
      'payment',
      'game',
      'account',
      'other'
    ];

    if (
      typeof category !== 'string' ||
      !allowedCategories.includes(category)
    ) {
      return res.status(400).json({
        error: 'Invalid feedback category'
      });
    }

    let cleanRating = null;

    if (
      rating !== undefined &&
      rating !== null &&
      rating !== ''
    ) {
      cleanRating = Number(rating);

      if (
        !Number.isInteger(cleanRating) ||
        cleanRating < 1 ||
        cleanRating > 5
      ) {
        return res.status(400).json({
          error: 'Rating must be between 1 and 5'
        });
      }
    }

    const [result] = await pool.query(
      `
      INSERT INTO user_feedback
        (
          user_id,
          category,
          subject,
          message,
          rating,
          status
        )
      VALUES (?, ?, ?, ?, ?, 'pending')
      `,
      [
        userId,
        category,
        cleanSubject,
        cleanMessage,
        cleanRating
      ]
    );

    const [[feedback]] = await pool.query(
      `
      SELECT
        id,
        user_id,
        category,
        subject,
        message,
        rating,
        status,
        admin_reply,
        replied_at,
        created_at
      FROM user_feedback
      WHERE id = ? AND user_id = ?
      `,
      [result.insertId, userId]
    );

    return res.status(201).json({
      success: true,
      message: 'Feedback submitted successfully',
      feedback
    });
  })
);

// ==========================================
// MY FEEDBACK HISTORY
// GET /api/feedback
// ==========================================

router.get(
  '/',
  safe(async (req, res) => {
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({
        error: 'Invalid user session'
      });
    }

    const page = Math.max(
      1,
      Math.min(
        100000,
        Number.parseInt(req.query.page, 10) || 1
      )
    );

    const limit = 20;
    const offset = (page - 1) * limit;

    const [feedback] = await pool.query(
      `
      SELECT
        id,
        category,
        subject,
        message,
        rating,
        status,
        admin_reply,
        replied_at,
        created_at,
        updated_at
      FROM user_feedback
      WHERE user_id = ?
      ORDER BY id DESC
      LIMIT ? OFFSET ?
      `,
      [userId, limit, offset]
    );

    const [[countRow]] = await pool.query(
      `
      SELECT COUNT(*) AS total
      FROM user_feedback
      WHERE user_id = ?
      `,
      [userId]
    );

    res.set('Cache-Control', 'no-store').json({
      success: true,
      feedback,
      total: Number(countRow.total),
      page,
      limit,
      totalPages: Math.ceil(Number(countRow.total) / limit)
    });
  })
);

// ==========================================
// SINGLE FEEDBACK DETAILS
// GET /api/feedback/:id
// ==========================================

router.get(
  '/:id',
  safe(async (req, res) => {
    const userId = getUserId(req);
    const feedbackId = Number(req.params.id);

    if (!userId) {
      return res.status(401).json({
        error: 'Invalid user session'
      });
    }

    if (
      !Number.isSafeInteger(feedbackId) ||
      feedbackId <= 0
    ) {
      return res.status(400).json({
        error: 'Invalid feedback ID'
      });
    }

    const [[feedback]] = await pool.query(
      `
      SELECT
        id,
        category,
        subject,
        message,
        rating,
        status,
        admin_reply,
        replied_at,
        created_at,
        updated_at
      FROM user_feedback
      WHERE id = ?
        AND user_id = ?
      `,
      [feedbackId, userId]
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
  })
);

module.exports = router;
