// Add only the new free arcade catalogue. Never reset admin edits or other categories.
const catalogue = require('./catalogue.json');
const categories = [['pvc', 'PVC', 7], ['fishing', 'Fishing', 8]];
const arcade = catalogue.filter(([category]) => categories.some(([code]) => code === category));

async function installArcade(db) {
  const [[provider]] = await db.query("SELECT id FROM game_providers WHERE code='internal' AND mode='sandbox'");
  if (!provider) throw new Error('Internal sandbox provider missing');
  const [groups] = await db.query('INSERT IGNORE INTO game_categories(code,name,sort_order) VALUES ?', [categories]);
  let added = 0;
  for (const [category, code, title, order] of arcade) {
    const [row] = await db.query(
      `INSERT IGNORE INTO games(provider_id,category_id,code,title,sort_order)
       SELECT ?,id,?,?,? FROM game_categories WHERE code=?`,
      [provider.id, code, title, order, category]
    );
    added += row.affectedRows;
  }
  return {categories: groups.affectedRows, games: added};
}

if (require.main === module) {
  require('dotenv').config({quiet:true});
  const {transaction} = require('../services/club');
  transaction(installArcade)
    .then(result => console.log('Arcade catalogue added', result))
    .catch(err => { console.error(err.code || err.name); process.exitCode = 1; })
    .finally(() => require('../config/db').end());
}

module.exports = {installArcade, arcade};
