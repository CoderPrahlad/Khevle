// Usage: node scripts/create_admin.js
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const readline = require('readline/promises');
const bcrypt = require('bcryptjs');
const pool = require('../config/db');

(async () => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: false });
  const lines = rl[Symbol.asyncIterator]();
  const ask = async (q) => { process.stdout.write(q); return ((await lines.next()).value || '').trim(); };
  try {
    const name = await ask('Name: ');
    const email = (await ask('Email: ')).toLowerCase();
    const password = await ask('Password (kam se kam 10 characters): ');
    if (!name || !email.includes('@') || password.length < 10) throw new Error('Details sahi nahi hain');
    const [[role]] = await pool.query("SELECT id FROM admin_roles WHERE name = 'super_admin'");
    if (!role) throw new Error('Pehle npm run migrate chalayein');
    await pool.query(
      'INSERT INTO admins (name, email, password_hash, role_id) VALUES (?, ?, ?, ?)',
      [name, email, await bcrypt.hash(password, 12), role.id]
    );
    console.log('Admin ban gaya:', email);
  } catch (e) {
    console.error(e.code === 'ER_DUP_ENTRY' ? 'Ye email pehle se hai' : e.message);
    process.exitCode = 1;
  } finally {
    rl.close();
    await pool.end();
  }
})();