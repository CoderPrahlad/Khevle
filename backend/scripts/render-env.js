// Local helper only. Never print credentials or overwrite a prepared file.
const fs = require('node:fs');
const path = require('node:path');
const {parse} = require('dotenv');
const root = path.resolve(__dirname, '../..');
const env = parse(fs.readFileSync(path.join(root,'backend/.env')));
const template = parse(fs.readFileSync(path.join(root,'render.env.example')));
const values = {...env, NODE_ENV:'production', DB_PORT:env.DB_PORT || '3306'};
const keys = Object.keys(template);
for (const name of ['GAME_GATEWAY_URL','GAME_LAUNCH_ORIGINS','APPROVED_LIVE_PAYMENT_PROVIDER']) {
  if (env[name]) keys.push(name);
}
const lines = keys.map(key => {
  const value = values[key];
  if (!value || /[\r\n]/.test(value)) throw Error('Missing or multiline value for '+key);
  if (/^[a-zA-Z0-9_./+=:@,-]+$/.test(value)) return key+'='+value;
  const quote = ["'",'"'].find(c=>!value.includes(c));
  if (!quote) throw Error('Set '+key+' manually using render.env.example');
  return key+'='+quote+value+quote;
});
const output = lines.join('\n')+'\n';
const parsed = parse(output);
if (keys.some(key=>parsed[key]!==values[key])) throw Error('Check special characters in your ENV values');
fs.writeFileSync(path.join(root,'.env.render'),output,{flag:'wx',mode:0o600});
console.log('Created private .env.render. Check DB_HOST and REAL_MONEY_ENABLED before importing. Do not commit this file.');
