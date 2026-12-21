const crypto = require('node:crypto');
const setting = 'private.hzura.sandbox.key';
const valid = key => /^hz_int_[A-Za-z0-9_-]{24,160}$/.test(key);

async function readKey(env) {
  const override = env.HZURA_SANDBOX_API_KEY?.trim();
  if (override) return valid(override) ? override : null;
  const [[row]] = await require('../config/db').execute(
    'SELECT setting_value FROM site_settings WHERE setting_key=? AND is_sensitive=1', [setting]);
  if (!row) return null;
  const bytes = Buffer.from(JSON.parse(row.setting_value).encrypted,'base64');
  const key = Buffer.from(env.PROVIDER_KEY_BASE64 || '', 'base64');
  const cipher = crypto.createDecipheriv('aes-256-gcm', key, bytes.subarray(0,12));
  cipher.setAAD(Buffer.from(setting));
  cipher.setAuthTag(bytes.subarray(12,28));
  const secret = Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString();
  return valid(secret) ? secret : null;
}
module.exports = {readKey, setting, valid};
