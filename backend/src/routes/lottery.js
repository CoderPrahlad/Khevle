const express = require('express');
const Joi = require('joi');
const pool = require('../../config/db');
const { requireAuth } = require('../middleware/auth');
const {debitStake} = require('../../services/rewards');
const { postToLedger } = require('../../services/ledger');
const {
  games,
  durations,
  options,
  draw,
  winners
} = require('../../services/draws');

const player = express.Router();
const admin = express.Router();

const safe = fn => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const enabledMode = () =>
  process.env.REAL_MONEY_ENABLED === 'true';

const key = game => 'demo.lottery.' + game;

const defaults = {
  enabled: true,
  timers: durations,
  reward: 0,
  message: 'Choose multiple predictions. Each option can be saved once per round.'
};

const PAGE_SIZE = 10;
const MAX_PAGES = 50;
const RESULT_LIMIT = PAGE_SIZE * MAX_PAGES;

const schema = Joi.object({
  enabled: Joi.boolean().required(),
  timers: Joi.array()
    .items(Joi.number().valid(...durations))
    .unique()
    .min(1)
    .required(),
  reward: Joi.number().min(0).optional(),
  message: Joi.string().max(160).required()
}).required().strict();

const K3_TOTAL_ODDS = {
  3: 50,
  4: 25,
  5: 15,
  6: 10,
  7: 8,
  8: 6.5,
  9: 6,
  10: 6,
  11: 6,
  12: 6,
  13: 6.5,
  14: 8,
  15: 10,
  16: 15,
  17: 25,
  18: 50
};

function payoutMultiplier(game, choice, result) {
  const [group, value] = String(choice).split(':');

  if (game === 'wingo' || game === 'trx') {
    const rolled = Number(result?.[0]);
    if (group === 'Number') return 9;
    if (group === 'Violet') return 4.5;
    if (group === 'Color') {
      if ((value === 'Green' && rolled === 5) || (value === 'Red' && rolled === 0)) {
        return 1.5;
      }
      return 2;
    }
    if (group === 'Size') return 2;
    return 2;
  }

  if (game === 'k3') {
    if (group === 'Pattern') {
      if (value === 'Triple') return 30;
      if (value === 'Pair') return 5;
      return 3;
    }
    if (group === 'Total') {
      const n = Number(value);
      if (Number.isInteger(n) && K3_TOTAL_ODDS[n]) {
        return K3_TOTAL_ODDS[n];
      }
      return 2; // Big, Small, Odd, Even
    }
    return 2;
  }

  if (game === '5d' || game === 'moto') {
    if (['Big', 'Small', 'Odd', 'Even'].includes(value)) return 2;
    return 9;
  }

  return 2;
}

async function settings(game, db = pool, lock = false) {
  const [[row]] = await db.query(
    'SELECT setting_value FROM site_settings WHERE setting_key=?' +
      (lock ? ' FOR UPDATE' : ''),
    [key(game)]
  );

  const stored = row ? JSON.parse(row.setting_value) : {};

  return {
    ...defaults,
    enabled: stored.enabled ?? true,
    timers: stored.timers || defaults.timers,
    reward: stored.reward ?? 0,
    message:
      stored.message && stored.message !== 'One free prediction per round.'
        ? stored.message
        : defaults.message
  };
}

async function transaction(fn) {
  const db = await pool.getConnection();

  try {
    await db.beginTransaction();

    const result = await fn(db);

    await db.commit();

    return result;
  } catch (error) {
    await db.rollback();
    throw error;
  } finally {
    db.release();
  }
}

const demoTimers=(game,fallback)=>game==='wingo'?[30,60,180,300]:game==='5d'?[60,180,300,600]:fallback;

// Scheduled games share published results. Unscheduled practice uses independent draws.
const practiceRooms=new Map();
player.get('/practice/:game',safe(async(req,res)=>{
  const {game}=req.params;
  if(!Object.hasOwn(games,game))return res.sendStatus(404);
  const [config,active]=await Promise.all([settings(game),available(game)]);
  const timers=demoTimers(game,config.timers);
  const seconds=timers.includes(Number(req.query.seconds))?Number(req.query.seconds):timers[0];
  const closes_at=endTime(seconds);
  const page=Number(req.query.page??1);
  if(!Number.isInteger(page)||page<1||page>MAX_PAGES)
    return res.status(400).json({error:'Invalid history page.'});
  const enabled=active&&config.enabled;
  const scheduled=enabledMode()&&config.timers.includes(seconds);
  const key=game+'-'+seconds;
  const room=practiceRooms.get(key)||{history:[]};
  if(!scheduled && room.end&&room.end<closes_at){
    const result=draw(game);
    room.history.unshift({result,closes_at:room.end,hits:winners(game,result)});
    room.history=room.history.slice(0,RESULT_LIMIT);
  }
  room.end=enabled&&!scheduled?closes_at:null;
  practiceRooms.set(key,room);
  const offset=(page-1)*PAGE_SIZE;
  const pageSize=page===1?(game==="moto"?100:30):PAGE_SIZE;
  const history=scheduled
    ? await resultPage(game,seconds,page,pageSize)
    : {rows:room.history.slice(offset,offset+pageSize),total:room.history.length};
  if(page>1)return res.set('Cache-Control','no-store').json(history);
  const rows=history.rows.map(row=>({...row,hits:row.hits??winners(game,row.result)}));
  res.set('Cache-Control','no-store').json({name:games[game],enabled,timers,seconds,closes_at,
    now:Date.now(),demo:true,practice:true,message:'Free practice · No payments or cash prizes',
    options:options(game),scheduled,history:rows,historyTotal:history.total,mine:[]});
}));

player.use(requireAuth);
player.use((req,res,next)=>{
  if(req.get('X-Viewer-Demo')==='1'&&!req.user.viewer)return res.sendStatus(403);
  next();
});
for (const router of [player, admin]) {
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');

    if (!enabledMode() && !req.user?.viewer && !(req.admin && req.method==='GET')) {
      return res.status(403).json({
        error: 'Lottery games are currently disabled (REAL_MONEY_ENABLED is false).'
      });
    }

    next();
  });
}

// Admin permissions
admin.use(safe(async (req, res, next) => {
  if (req.admin.readOnly && req.method === 'GET') return next();
  const [[permission]] = await pool.query(
    `SELECT 1
     FROM admin_permissions p
     JOIN admins a ON a.role_id=p.role_id
     WHERE a.id=?
       AND p.permission IN ('*','games.manage')`,
    [req.admin.id]
  );

  if (!permission) {
    return res.status(403).json({
      error: 'Game management permission required'
    });
  }

  next();
}));

// Admin game settings
admin.get('/', safe(async (req, res) => {
  const configs = await Promise.all(
    Object.entries(games).map(async ([id, name]) => ({
      id,
      name,
      ...await settings(id)
    }))
  );

  if (req.query.scope === 'config') return res.json({ configs, durations });
  const [recent] = await pool.query(
    `SELECT
       user_id,
       game,
       seconds,
       closes_at,
       choice,
       reward AS stake,
       earned,
       correct,
       (correct IS NULL AND earned IS NOT NULL) archived
     FROM demo_picks
     ORDER BY id DESC
     LIMIT 30`
  );

  const [rounds] = await pool.query(
    'SELECT game,seconds,closes_at,result FROM demo_rounds WHERE result IS NOT NULL ORDER BY closes_at DESC LIMIT 100'
  );
  const [jobs] = await pool.query(
    "SELECT status,last_success,error_code,failures FROM club_jobs WHERE name='rounds'"
  );
  res.json({
    rounds,
    job: jobs[0],
    configs,
    durations,
    recent
  });
}));

admin.put('/:game', safe(async (req, res) => {
  const { game } = req.params;

  const { error, value } = schema.validate(req.body);

  if (!Object.hasOwn(games, game) || error) {
    return res.status(400).json({
      error: 'Invalid game settings'
    });
  }

  const updated = {
    ...value,
    reward: value.reward ?? 0,
    freePractice: false
  };

  await transaction(async db => {
    const old = await settings(game, db, true);
    const json = JSON.stringify(updated);

    await db.query(
      `INSERT INTO site_settings
         (setting_key,setting_value,updated_by)
       VALUES(?,?,?)
       ON DUPLICATE KEY UPDATE
         setting_value=?,
         updated_by=?`,
      [
        key(game),
        json,
        req.admin.id,
        json,
        req.admin.id
      ]
    );

    if (updated.enabled && await available(game, db, true)) {
      await db.query(
        'INSERT IGNORE INTO demo_rounds(game,seconds,closes_at) VALUES ?',
        [updated.timers.map(s => [game, s, endTime(s)])]
      );
    }

    await db.query(
      `INSERT INTO audit_logs
         (actor_type,actor_id,action,entity_id,old_value,new_value)
       VALUES('admin',?,'lottery.settings',?,?,?)`,
      [
        req.admin.id,
        game,
        JSON.stringify(old),
        json
      ]
    );
  });

  res.json(await settings(game));
}));

admin.put('/:game/result', safe(async (req, res) => {
  const { game } = req.params;
  if (!Object.hasOwn(games, game)) return res.sendStatus(404);
  if (req.admin.readOnly) return res.sendStatus(403);

  const { closes_at, seconds, result } = req.body || {};
  if (!durations.includes(seconds)) {
    return res.status(400).json({ error: 'Select a valid duration.' });
  }
  if (!Number.isSafeInteger(closes_at)) {
    return res.status(400).json({ error: 'Select an open round.' });
  }

  const count = game === '5d' ? 5 : ['k3', 'moto'].includes(game) ? 3 : 1;
  const valid = value => Number.isInteger(value) && (
    game === 'k3' ? value >= 1 && value <= 6 :
    game === 'moto' ? value >= 1 && value <= 10 :
    value >= 0 && value <= 9
  );
  if (
    result !== null &&
    (!Array.isArray(result) ||
      result.length !== count ||
      !result.every(valid) ||
      (game === 'moto' && new Set(result).size !== count))
  ) {
    return res.status(400).json({ error: 'Invalid result for this game.' });
  }

  const outcome = await transaction(async db => {
    const [[round]] = await db.query(
      `SELECT result,preset_result FROM demo_rounds
       WHERE game=? AND seconds=? AND closes_at=? FOR UPDATE`,
      [game, seconds, closes_at]
    );
    if (!round) {
      return { status: 409, error: 'Round is not available.' };
    }
    if (round.result || closes_at <= Date.now()) {
      return { status: 409, error: 'Round already closed.' };
    }

    await db.query(
      'UPDATE demo_rounds SET preset_result=? WHERE game=? AND seconds=? AND closes_at=?',
      [result?.join(',') ?? null, game, seconds, closes_at]
    );
    await db.query(
      `INSERT INTO audit_logs(actor_type,actor_id,action,entity_id,new_value)
       VALUES('admin',?,'lottery.result',?,?)`,
      [req.admin.id, game, JSON.stringify({ closes_at, result, previous: round.preset_result ?? null })]
    );
    return null;
  });

  if (outcome) {
    return res.status(outcome.status).json({ error: outcome.error });
  }
  res.json({ ok: true });
}));

// Preserve completed results and pending predictions
async function pruneResults() {
  const [groups] = await pool.query(
    `SELECT game,seconds
     FROM demo_rounds
     WHERE result IS NOT NULL
     GROUP BY game,seconds
     HAVING COUNT(*)>?`,
    [RESULT_LIMIT]
  );

  for (const { game, seconds } of groups) {
    const [[boundary]] = await pool.query(
      `SELECT closes_at
       FROM demo_rounds
       WHERE game=?
         AND seconds=?
         AND result IS NOT NULL
       ORDER BY closes_at DESC
       LIMIT 1 OFFSET ?`,
      [game, seconds, RESULT_LIMIT - 1]
    );

    if (!boundary) continue;

    await pool.query(
      `DELETE r
       FROM demo_rounds r
       LEFT JOIN demo_picks p
         ON p.game=r.game
         AND p.seconds=r.seconds
         AND p.closes_at=r.closes_at
         AND p.earned IS NULL
       WHERE r.game=?
         AND r.seconds=?
         AND r.closes_at<?
         AND r.result IS NOT NULL
         AND p.id IS NULL`,
      [game, seconds, boundary.closes_at]
    );
  }
}

// Generate results and settle wallet payouts
let running = null;
let nextSweep = 0;

function settle() {
  if (!running) {
    running = processDue().finally(() => {
      running = null;
    });
  }

  return running;
}

async function processDue() {
  // In demo-only mode process only rounds with a linked viewer entry.
  const demoOnly = !enabledMode();

  const [due] = await pool.query(
    `SELECT *
     FROM demo_rounds due_round
     WHERE result IS NULL
       AND closes_at<=?
       ${demoOnly ? `AND EXISTS (SELECT 1 FROM demo_picks p JOIN club_viewers v ON v.user_id=p.user_id
          WHERE p.game=due_round.game AND p.seconds=due_round.seconds AND p.closes_at=due_round.closes_at)` : ''}
     ORDER BY closes_at
     LIMIT 100`,
    [Date.now()]
  );

  if (due.length) {
    const cases = due.map(() => 'WHEN game=? AND seconds=? AND closes_at=? THEN ?').join(' ');
    const values = due.flatMap(r => [
      r.game,
      r.seconds,
      r.closes_at,
      r.preset_result
        ? JSON.stringify(r.preset_result.split(',').map(Number))
        : JSON.stringify(draw(r.game))
    ]);
    await pool.query(
      'UPDATE demo_rounds SET result=CASE ' + cases +
      ' ELSE result END,preset_result=NULL WHERE result IS NULL AND (game,seconds,closes_at) IN (' +
      due.map(() => '(?,?,?)').join(',') + ')',
      [...values, ...due.flatMap(r => [r.game, r.seconds, r.closes_at])]
    );
  }

  // Grade each bet against the persisted draw and credit winnings via ledger
  const [pending] = await pool.query(
    `SELECT p.id, p.user_id, p.game, p.seconds, p.closes_at, p.choice, p.reward AS stake, r.result, v.user_id AS viewer
     FROM demo_picks p
     JOIN demo_rounds r USING(game, seconds, closes_at)
     LEFT JOIN club_viewers v ON v.user_id=p.user_id
     WHERE p.earned IS NULL AND r.result IS NOT NULL
       ${demoOnly ? 'AND v.user_id IS NOT NULL' : ''}
     LIMIT 500`
  );

  for (const pick of pending) {
    const parsedResult = JSON.parse(pick.result);
    const won = winners(pick.game, parsedResult).includes(pick.choice);
    const stake = Number(pick.stake) || 0;
    const winAmount = won && stake > 0
      ? Math.round(stake * payoutMultiplier(pick.game, pick.choice, parsedResult) * 100) / 100
      : 0;

    try {
      await transaction(async db => {
        const [[lockedPick]] = await db.query(
          'SELECT id, earned FROM demo_picks WHERE id = ? FOR UPDATE',
          [pick.id]
        );
        if (!lockedPick || lockedPick.earned !== null) return;

        if (winAmount > 0) {
          await postToLedger(db, {
            userId: pick.user_id,
            bucket: pick.viewer ? 'bonus' : 'main',
            direction: 'credit',
            type: 'win',
            amount: winAmount,
            idempotencyKey: `lottery:win:${pick.id}`,
            note: `${pick.game.toUpperCase()} ${pick.seconds}s win (${pick.choice})`
          });
        }

        await db.query(
          'UPDATE demo_picks SET correct = ?, earned = ? WHERE id = ? AND earned IS NULL',
          [won ? 1 : 0, Math.round(winAmount), pick.id]
        );
      });
    } catch (err) {
      console.error('Failed to settle pick', pick.id, err.message);
    }
  }

  if (!demoOnly && (due.length || Date.now() >= nextSweep)) {
    try {
      await pruneResults();
      nextSweep = Date.now() + 60000;
    } catch (error) {
      console.error(
        'Round cleanup deferred',
        error.code || error.message
      );
    }
  }

  return due.length === 100 || pending.length === 500;
}

player.use('/:game', safe(async (req, res, next) => {
  if (!Object.hasOwn(games, req.params.game)) {
    return res.sendStatus(404);
  }

  next();
}));

async function available(game, db = pool, lock = false) {
  const [[row]] = await db.query(
    `SELECT 1
     FROM games g
     JOIN game_categories c
       ON c.id=g.category_id
     JOIN game_providers gp ON gp.id=g.provider_id AND gp.mode='sandbox' AND gp.status='active' AND gp.code='internal'
     WHERE g.code=?
       AND g.status='active'
       AND c.is_active=1
     LIMIT 1` + (lock ? ' FOR UPDATE' : ''),
    [game]
  );

  return Boolean(row);
}

const endTime = seconds =>
  (Math.floor(Date.now() / (seconds * 1000)) + 1) *
  seconds *
  1000;

async function resultPage(
  game,
  seconds,
  page,
  limit = PAGE_SIZE
) {
  const [rows] = await pool.query(
    `SELECT closes_at,result,
            COUNT(*) OVER () AS total
     FROM demo_rounds
     WHERE game=?
       AND seconds=?
       AND result IS NOT NULL
     ORDER BY closes_at DESC
     LIMIT ? OFFSET ?`,
    [
      game,
      seconds,
      limit,
      (page - 1) * PAGE_SIZE
    ]
  );

  return {
    total: Math.min(
      RESULT_LIMIT,
      rows[0]?.total ?? 0
    ),
    rows: rows.map(({ closes_at, result }) => ({
      closes_at,
      result: JSON.parse(result)
    }))
  };
}

// Read-only monitoring uses the same authorization and time boundaries as the game.
admin.get('/:game/monitor', safe(require('./roundMonitor')({ settings, available, endTime, MAX_PAGES, PAGE_SIZE })));

// Public game result history
player.get('/:game/history', safe(async (req, res) => {
  const { game } = req.params;
  const seconds = Number(req.query.seconds);
  const page = Number(req.query.page ?? 1);

  if (
    !durations.includes(seconds) ||
    !Number.isInteger(page) ||
    page < 1 ||
    page > MAX_PAGES
  ) {
    return res.status(400).json({
      error: 'Invalid game, timer or history page'
    });
  }

  res.json(
    await resultPage(game, seconds, page)
  );
}));

// Game details with current wallet balance
player.get('/:game', safe(async (req, res) => {
  const { game } = req.params;

  const receivedAt = Date.now();
  const [config, active] = await Promise.all([settings(game), available(game)]);
  config.enabled = config.enabled && active;
  if(req.user.viewer)config.timers=demoTimers(game,config.timers);

  const requestedSeconds = Number(req.query.seconds);

  const seconds = config.timers.includes(requestedSeconds)
    ? requestedSeconds
    : config.timers[0];

  let closes_at = endTime(seconds);

  async function ensureCurrent(end) {
    if (!config.enabled) return;
    await pool.query(
      'INSERT IGNORE INTO demo_rounds(game,seconds,closes_at) VALUES(?,?,?)',
      [game, seconds, end]
    );
  }

  const [_, history, [mine], [[walletRow]]] = await Promise.all([
    ensureCurrent(closes_at),
    resultPage(game, seconds, 1, game === "moto" ? 100 : 30),
    pool.query(
      `SELECT
         p.id, p.submitted_at, p.closes_at,
         p.seconds,
         p.choice,
         p.correct,
         (p.correct IS NULL AND p.earned IS NOT NULL) archived,
         r.result,
         p.reward AS stake,
         p.earned,
         credit.amount AS payout
       FROM demo_picks p
       LEFT JOIN wallet_ledger credit
         ON credit.user_id=p.user_id AND credit.direction='credit' AND credit.type='win'
         AND credit.idempotency_key=CONCAT('lottery:win:',p.id)
       LEFT JOIN demo_rounds r
         ON r.game=p.game
         AND r.seconds=p.seconds
         AND r.closes_at=p.closes_at
       WHERE p.user_id=?
         AND p.game=?
       ORDER BY p.id DESC
       LIMIT 100`,
      [req.user.sub, game]
    ),
    pool.query('SELECT IF(?,bonus_balance,balance) AS balance FROM wallets WHERE user_id = ? LIMIT 1', [req.user.viewer,req.user.sub])
  ]);

  if (closes_at <= Date.now()) {
    closes_at = endTime(seconds);
    await ensureCurrent(closes_at);
  }

  const format = row => ({
    ...row,
    result: row.result
      ? JSON.parse(row.result)
      : null
  });

  res.json({
    ...config,
    coinEntry: true,
    demo: req.user.viewer,
    seconds,
    closes_at,
    receivedAt,
    now: Date.now(),
    name: games[game],
    options: options(game),
    history: history.rows,
    historyTotal: history.total,
    mine: mine.map(format),
    practicePoints: 0,
    balance: walletRow ? Number(walletRow.balance) : 0
  });
}));

// Viewer stakes and winnings stay in the non-withdrawable bonus bucket.
player.post('/:game', safe(async (req, res) => {
  const { game } = req.params;

  const {
    seconds,
    closes_at,
    choice,
    amount,
    unit,
    quantity
  } = req.body || {};

  const stake = Number(
    amount !== undefined
      ? amount
      : (Number(unit) || 1) * (Number(quantity) || 1)
  );

  if (!Number.isInteger(stake) || stake < 1 || stake > 1000000) {
    return res.status(400).json({
      error: 'Invalid bet amount'
    });
  }

  const allowed = Object.entries(options(game))
    .some(([group, list]) =>
      list.some(item => choice === group + ':' + item)
    );

  if (
    !allowed ||
    !durations.includes(seconds) ||
    !Number.isSafeInteger(closes_at)
  ) {
    return res.status(400).json({
      error: 'Invalid prediction'
    });
  }

  try {
    const accepted = await transaction(async db => {
      const config = await settings(game, db, true);

      if (
        !config.enabled ||
        !await available(game, db, true) ||
        !(req.user.viewer?demoTimers(game,config.timers):config.timers).includes(seconds)
      ) {
        return false;
      }

      const [[round]] = await db.query(
        `SELECT closes_at
         FROM demo_rounds
         WHERE game=?
           AND seconds=?
           AND closes_at=?
           AND result IS NULL
         FOR UPDATE`,
        [game, seconds, closes_at]
      );

      if (
        !round ||
        closes_at !== endTime(seconds) ||
        closes_at - Date.now() <= 5000
      ) {
        return false;
      }

      const [entry] = await db.query(
        `INSERT INTO demo_picks
           (user_id,game,seconds,closes_at,choice,reward,submitted_at)
         VALUES(?,?,?,?,?,?,UTC_TIMESTAMP(3))`,
        [
          req.user.sub,
          game,
          seconds,
          closes_at,
          choice,
          stake
        ]
      );

      const ledgerResult = await debitStake(db, req.user.sub, stake, entry.insertId,
        `${games[game]} ${seconds}s bet (${choice})`, req.user.viewer);

      return {
        id: entry.insertId,
        choice,
        stake,
        balance: Number(ledgerResult.balanceAfter)
      };
    });

    if (!accepted) {
      return res.status(409).json({
        error: 'Round closed or settings changed. Refresh and try again.'
      });
    }

    res.status(201).json(accepted);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'This choice is already placed for this round.',
        code: 'DUPLICATE_CHOICE'
      });
    }

    if (error.message === 'Insufficient balance' || error.message === 'Wallet not found') {
      return res.status(400).json({
        error: error.message
      });
    }

    throw error;
  }
}));

// Align work to the shortest supported interval instead of polling MySQL every second.
async function schedule() {
  if (!enabledMode()) return !await settle();
  const [claim] = await pool.query(
    "UPDATE club_jobs SET status='running',last_run=NOW(),lease_until=DATE_ADD(NOW(),INTERVAL 45 SECOND) WHERE name='rounds' AND (lease_until IS NULL OR lease_until<NOW())"
  );
  if (!claim.affectedRows) return false;
  try {
    const [enabled] = await pool.query(
      `SELECT g.code,s.setting_value FROM games g
       JOIN game_categories c ON g.category_id=c.id AND c.is_active=1
       JOIN game_providers gp ON gp.id=g.provider_id AND gp.mode='sandbox' AND gp.status='active' AND gp.code='internal'
       LEFT JOIN site_settings s ON s.setting_key=CONCAT('demo.lottery.',g.code)
       WHERE g.status='active' AND g.code IN (?)`,
      [Object.keys(games)]
    );
    const rounds = enabled.flatMap(row => {
      const cfg = row.setting_value ? JSON.parse(row.setting_value) : defaults;
      return cfg.enabled ? cfg.timers.filter(t => durations.includes(t)).map(t => [row.code, t, endTime(t)]) : [];
    });
    if (rounds.length) {
      await pool.query('INSERT IGNORE INTO demo_rounds(game,seconds,closes_at) VALUES ?', [rounds]);
    }
    let backlog = await settle();
    for (let i = 1; backlog && i < 5; i++) backlog = await settle();
    await pool.query(
      "UPDATE club_jobs SET status='ok',last_success=NOW(),failures=0,error_code=NULL,lease_until=NULL WHERE name='rounds'"
    );
    return !backlog;
  } catch (e) {
    await pool.query(
      "UPDATE club_jobs SET status='error',failures=failures+1,error_code=?,lease_until=NULL WHERE name='rounds'",
      [e.code || e.name]
    );
    throw e;
  }
}

function start() {
  async function tick() {
    let retry = false;
    try {
      retry = await schedule() === false;
    } catch (e) {
      retry = true;
      console.error('Schedule failed', e.code || e.name);
    }
    const boundary = 30000 - Date.now() % 30000 + 50;
    setTimeout(tick, retry ? Math.min(boundary, 5000) : boundary).unref();
  }
  tick();
}

module.exports = {
  schedule,
  start,
  player,
  admin,
  settle
};
