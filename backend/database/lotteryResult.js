module.exports = async function migrateLotteryResult(db) {
  const fs = require('node:fs');
  const path = require('node:path');
  const sql = fs.readFileSync(
    path.join(__dirname, '..', '..', 'database', 'lottery.sql'),
    'utf8'
  );
  for (const statement of sql.split(';')) {
    if (statement.trim()) await db.query(statement.trim());
  }

  const [columns] = await db.query('SHOW COLUMNS FROM demo_rounds');
  if (!columns.some(column => column.Field === 'preset_result')) {
    await db.query('ALTER TABLE demo_rounds ADD COLUMN preset_result VARCHAR(64) NULL AFTER result');
  }
};
