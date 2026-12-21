
 // Usage: npm run migrate (reads database/database.sql, safe to re-run)
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mysql = require('mysql2/promise');

(async () => {
  const sql = fs.readFileSync(
    path.join(__dirname, '..', '..', 'database', 'database.sql'),
    'utf8'
  );

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    multipleStatements: true,
  });

  try {
    console.log('Running database.sql ...');
    await conn.query(sql);
    await conn.query(fs.readFileSync(path.join(__dirname,'../../database/member-tools.sql'),'utf8').replace(/^\uFEFF/,''));
    await require('./bannerDates')(conn);
    await require('./trc20Withdrawals')(conn);
    await require('./viewers')(conn);
    await require('./adminPanel')(conn);
    await require('./lotteryResult')(conn);

    // Support Center: Live Chat + editable external links
    await require('./supportCenter')(conn);

    // Admin → Website: Linked User ID + One-Time Auto Login
    await require('./adminWebsiteLogin')(conn);

    const [rows] = await conn.query(
      'SELECT COUNT(*) AS c FROM information_schema.tables WHERE table_schema = DATABASE()'
    );

    console.log(`Done. Tables in ${process.env.DB_NAME}: ${rows[0].c}`);
  } catch (e) {
    console.error('Migration failed:', e.sqlMessage || e.message);
    process.exitCode = 1;
  } finally {
    await conn.end();
  }
})();
