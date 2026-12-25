const publicRead = require('../../services/publicRead');
const express = require('express');
const router  = express.Router();
const pool = require('../../config/db');
const {requireAuth} = require('../middleware/auth');
const {calendar} = require('../../services/club');
const {arcade} = require('../../database/arcade');

// async error se server crash na ho
router.get('/android.apk',require('./apk').download);
router.use('/hzura',require('../../providers/hzuraCatalogue')());
router.use(require('./studio').publicRouter);
const safe = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const gateway=require('../../providers/gateway');
router.post('/launch',requireAuth,gateway.launch);

// GET /api/games — all active games grouped by category
router.get('/', safe(publicRead(async () => {
  const [[games],external] = await Promise.all([pool.query(
    `SELECT g.id, g.title, g.code, g.image_url, g.is_popular,g.is_new,g.featured,gc.image_url category_image,
            gc.name AS category_name, gc.code AS category_code,
            (SELECT setting_value FROM site_settings WHERE setting_key='games.depositPrompt') AS deposit_prompt
     FROM games g
     JOIN game_categories gc ON gc.id = g.category_id
     JOIN game_providers p ON p.id=g.provider_id AND p.mode='sandbox' AND p.status='active' AND p.code='internal'
     WHERE g.status = 'active' AND gc.is_active = 1
     ORDER BY gc.sort_order,g.featured DESC, g.is_popular DESC, g.sort_order, g.title`
  ), gateway.available(null)]);
  const map = Object.create(null);
  for (const row of games) {
    if (!map[row.category_code]) {
      map[row.category_code] = { name: row.category_name,image:row.category_image, slug: row.category_code, games: [] };
    }
    const providerGame=row.category_code==="lottery"?null:external?.get(row.code);
    map[row.category_code].games.push({
      id: row.id, name: providerGame?.title || row.title, slug: row.code, launchable: !!providerGame,
      depositPrompt: !!external && !providerGame && row.category_code!=='lottery' && String(row.deposit_prompt)==='true',
      thumbnail: row.image_url, featured: !!row.featured,popular:!!row.is_popular,isNew:!!row.is_new,
    });
  }
  return { categories: Object.values(map) };
})));

// Free arcade only. Save a play record, never an amount or a client-provided score.
router.post('/arcade/finish', requireAuth, safe(async (req, res) => {
  const code = req.body?.code;
  const entry = arcade.find(row => row[1] === code);
  if (!entry) return res.status(400).json({error:'Unknown arcade game.'});
  const [result] = await pool.query(
    `INSERT INTO game_sessions(user_id,game_id,status,ended_at)
     SELECT ?,g.id,'ended',UTC_TIMESTAMP() FROM games g
     JOIN game_categories c ON c.id=g.category_id AND c.is_active=1 AND c.code=?
     JOIN game_providers p ON p.id=g.provider_id AND p.code='internal' AND p.mode='sandbox' AND p.status='active'
     WHERE g.code=? AND g.status='active'`, [req.user.sub,entry[0],code]
  );
  if (!result.affectedRows) return res.status(404).json({error:'This game is unavailable.'});
  res.status(201).json({saved:true});
}));

// Rank distinct saved games for the current Indian calendar day. No money or private profile fields.
router.get('/leaderboard', safe(async (req, res) => {
  const {day} = calendar();
  const start = new Date(day + 'T00:00:00+05:30');
  const [items] = await pool.query(
    `SELECT CONCAT('Player •••',RIGHT(u.public_id,4)) AS player, COUNT(DISTINCT s.game_id) AS games
     FROM game_sessions s JOIN users u ON u.id=s.user_id AND u.status='active'
     JOIN games g ON g.id=s.game_id
     JOIN game_categories c ON c.id=g.category_id AND c.code<>'lottery'
     JOIN game_providers p ON p.id=g.provider_id AND p.code='internal' AND p.mode='sandbox'
     WHERE s.status='ended' AND s.ended_at>=? AND s.ended_at<?
     GROUP BY s.user_id,u.public_id ORDER BY games DESC,MIN(s.ended_at),s.user_id LIMIT 10`,
    [start, new Date(start.getTime()+86400000)]
  );
  res.json({day,items});
}));

// GET /api/games/banners
router.get('/banners', safe(publicRead(async () => {
  const [rows] = await pool.query(
    `SELECT id, image_url, link_url, sort_order FROM banners WHERE is_active = 1 AND (starts_at IS NULL OR starts_at<=UTC_TIMESTAMP()) AND (ends_at IS NULL OR ends_at>UTC_TIMESTAMP()) ORDER BY sort_order,id`
  );
  return { banners: rows };
})));

// GET /api/games/announcements
router.get('/announcements', safe(publicRead(async () => {
  const [rows] = await pool.query(
    `SELECT id, title, body AS content FROM announcements
     WHERE is_active = 1
       AND (starts_at IS NULL OR starts_at <= NOW())
       AND (ends_at IS NULL OR ends_at >= NOW())
     ORDER BY created_at DESC LIMIT 5`
  );
  // Replace only the original seeded message on existing installations.
  for (const row of rows) {
    if (row.title === 'Welcome to KHELV CLUB' && row.content === 'Play with demo coins only. Visit Activity to claim your daily check-in.') {
      row.content = 'Visit Activity to claim your daily check-in.';
    }
  }
  return { announcements: rows };
})));

module.exports = router;
