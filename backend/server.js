
require('dotenv').config();

// Retired deployments must never fall through to the primary site's data or jobs.
if (process.env.RENDER_SITE_SLUG || process.env.TENANT_EXTENSION === 'true' ||
    process.env.RENDER_EXTERNAL_HOSTNAME === 'king-club.onrender.com') {
  require('node:http').createServer((req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.writeHead(req.url === '/api/health' ? 200 : 410);
    res.end('Site disabled');
  }).listen(process.env.PORT || 5000);
  return;
}

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const fs = require('fs');
const path = require('path');

const pool = require('./config/db');

const app = express();
if (process.env.RENDER === 'true') app.set('trust proxy', 1);

app.disable('x-powered-by');

app.use(helmet({contentSecurityPolicy:{directives:{
  'img-src':["'self'",'data:','https://hzura.com','https://*.hzura.com']
}}}));

app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

app.use(cors({
  origin: (process.env.CORS_ORIGINS || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean),
  credentials: true
}));

app.use('/api/casino/callback', require('./providers/hzuraCallback')());

app.use(express.json({
  limit: '1mb'
}));

app.use(morgan(
  process.env.NODE_ENV === 'production'
    ? 'combined'
    : 'dev'
));

app.use('/api', require('./services/requestLimits').api);

// Health check
app.get('/api/health', async (req, res) => {
  let db = 'down';

  try {
    await pool.query('SELECT 1');
    db = 'up';
  } catch (error) {
    console.error('Health check DB error', error.code);
  }

  res.json({
    status: 'ok',
    db,
    realMoneyEnabled:
      process.env.REAL_MONEY_ENABLED === 'true',
    time: new Date().toISOString()
  });
});

// Existing routes
const lottery = require('./src/routes/lottery');

app.use('/api/lottery', lottery.player);

app.use('/api/club', require('./src/routes/club'));
app.use('/api/notifications', require('./src/routes/notifications'));
app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/games', require('./src/routes/games'));

// User Feedback API
app.use('/api/feedback', require('./src/routes/feedback'));

// Mount withdrawals BEFORE /api/wallet so /api/wallet/withdrawals is not shadowed
const withdrawalsRoutePath = path.join(
  __dirname,
  'src',
  'routes',
  'withdrawals.js'
);

if (fs.existsSync(withdrawalsRoutePath)) {
  app.use('/api/wallet/withdrawals', require(withdrawalsRoutePath));
}

app.use('/api/wallet', require('./src/routes/wallet'));
app.use('/api/admin', require('./src/routes/admin'));

// Payment route
const paymentsRoutePath = path.join(
  __dirname,
  'src',
  'routes',
  'payments.js'
);

if (fs.existsSync(paymentsRoutePath)) {
  app.use(
    '/api/payments',
    require(paymentsRoutePath)
  );
} else {
  console.log(
    'Payment API pending: src/routes/payments.js'
  );
}

if (process.argv.includes('--web')) require('./web')(app);

if (process.env.CLUB_JOBS_DISABLED !== 'true') {
  lottery.start();
  require('./src/routes/testRounds').start();
  require('./providers/sandbox').schedule();
}

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not found'
  });
});

// Error handler
app.use((err, req, res, next) => {
  if (err.code === 'ER_USER_LIMIT_REACHED') {
    return res.status(503).set('Retry-After', '30').json({
      error: 'Database temporarily unavailable. Please try again later.'
    });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      error: 'Request too large'
    });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Invalid JSON'
    });
  }

  console.error(
    'API error', req.method, req.route?.path || req.baseUrl,
    err.code || err.name
  );

  res.status(500).json({
    error: 'Internal server error'
  });
});

const port = process.env.PORT || 5000;

app.listen(port, () => {
  console.log(`API running on port ${port}`);
});
