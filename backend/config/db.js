
const mysql = require('mysql2/promise');

const limit = Number(process.env.DB_POOL_LIMIT || 5);
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,

  ...(process.env.DB_TLS==='true'?{ssl:{rejectUnauthorized:true,verifyIdentity:true}}:{}),
  waitForConnections: true,
  connectionLimit: Number.isInteger(limit) && limit >= 2 && limit <= 32 ? limit : 5,
  queueLimit: 50,
  connectTimeout: 10000,

  timezone: 'Z',
  decimalNumbers: true,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

// Initialize each MySQL session before the first application query.
pool.on('connection', connection => {
  connection.query("SET time_zone = '+00:00'", error => {
    if(error) connection.destroy();
  });
});
require('./connectionReuse')(pool.pool);
module.exports = pool;
