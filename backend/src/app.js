
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const app = express();

// Security & middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// Routes
const authRoutes = require('./routes/auth');
const gamesRoutes = require('./routes/games');
const feedbackRoutes = require('./routes/feedback');

// Health
app.use('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    time: new Date()
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/games', gamesRoutes);

// User Feedback
app.use('/api/feedback', feedbackRoutes);

module.exports = app;
