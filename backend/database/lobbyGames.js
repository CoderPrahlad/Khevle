require('dotenv').config({quiet:true});
const {transaction}=require('../services/club');
const pool=require('../config/db');
const codes=new Set(['power-of-the-kraken','go-rush','chicken-road-2','vortex']);
const additions=require('./catalogue.json').filter(([,code])=>codes.has(code));
transaction(async db=>{
  for(const [category,code,title,order] of additions){
    await db.query(`INSERT INTO games(provider_id,category_id,code,title,sort_order)
      SELECT p.id,c.id,?,?,? FROM game_providers p CROSS JOIN game_categories c
      WHERE p.code='internal' AND p.mode='sandbox' AND c.code=?
      AND NOT EXISTS (SELECT 1 FROM games WHERE code=?)`,[code,title,order,category,code]);
  }
  const [games]=await db.query('SELECT code,status FROM games WHERE code IN (?)',[[...codes]]);
  console.log(games);
}).catch(e=>{console.error(e.code||e.message);process.exitCode=1}).finally(()=>pool.end());
