

const express = require('express');
const pool = require('../../config/db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

// Get logged-in user's notifications
router.get('/', async (req, res) => {
  try {
    const userId = req.user.sub;

    const [notifications] = await pool.query(
      `SELECT
         id,
         type,
         title,
         body,
         read_at,
         created_at
       FROM notifications
       WHERE user_id = ?
       ORDER BY id DESC
       LIMIT 100`,
      [userId]
    );

    const [information] = await pool.query(
      `SELECT id, title, body, created_at FROM notifications
       WHERE user_id IS NULL ORDER BY id DESC LIMIT 80`
    );

    const unread = notifications.filter(
      notification => !notification.read_at
    ).length;

    res.json({
      success: true,
      notifications,
      information,
      unread
    });
  } catch (error) {
    console.error('Notifications GET error:', error);

    res.status(500).json({
      error: 'Unable to load notifications'
    });
  }
});

// Mark all notifications as read
router.post('/read', async (req, res) => {
  try {
    await pool.query(
      `UPDATE notifications
       SET read_at = NOW()
       WHERE user_id = ?
         AND read_at IS NULL`,
      [req.user.sub]
    );

    res.json({
      success: true,
      message: 'All notifications marked as read'
    });
  } catch (error) {
    console.error('Notifications READ error:', error);

    res.status(500).json({
      error: 'Unable to update notifications'
    });
  }
});

// Delete one notification
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^[1-9]\d*$/.test(id)) {
      return res.status(400).json({
        error: 'Invalid notification ID'
      });
    }

    const [result] = await pool.query(
      `DELETE FROM notifications
       WHERE id = ?
         AND user_id = ?`,
      [id, req.user.sub]
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        error: 'Notification not found'
      });
    }

    res.json({
      success: true,
      message: 'Notification deleted'
    });
  } catch (error) {
    console.error('Notification DELETE error:', error);

    res.status(500).json({
      error: 'Unable to delete notification'
    });
  }
});

module.exports = router;
