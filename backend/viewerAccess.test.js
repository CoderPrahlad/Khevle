const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const pool = require('./config/db');

test('viewer sees payment details and cannot mutate admin data', async t => {
  process.env.JWT_ACCESS_SECRET = require('node:crypto').randomUUID();
  process.env.JWT_REFRESH_SECRET = require('node:crypto').randomUUID();
  const app = express();
  app.use('/admin', require('./src/routes/admin'));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await require('node:events').once(server, 'listening');
  t.mock.method(pool, 'query', async sql => {
    if (sql.includes('FROM admin_sessions')) return [[{id:2, role:'club_viewer', session_version:1}]];
    if (sql.includes('FROM manual_payment_settings')) return [[{account_number:'12345',upi_id:'demo@test'}]];
    if (sql.includes('COUNT(*)')) return [[{total:1}]];
    if (sql.includes('w.account_number')) return [[{account_number:'67890'}]];
    throw Error('Unexpected database operation');
  });
  const token = jwt.sign({sub:2,sid:'test',version:1},process.env.JWT_ACCESS_SECRET + ':admin');
  async function call(path, method='GET', status=200) {
    const result = await fetch('http://127.0.0.1:' + server.address().port + '/admin/' + path,
      {method,headers:{Authorization:'Bearer ' + token}});
    assert.equal(result.status,status,method+' '+path);
    return result.json();
  }
  assert.equal((await call('payment-settings')).settings.account_number,'12345');
  assert.equal((await call('withdrawals?manage=1')).withdrawals[0].account_number,'67890');
  for (const [path,method] of [['payment-settings','PUT'],['withdrawals/1','PATCH'],
    ['profile','PUT'],['profile/password','PUT'],['operations/viewers/1','DELETE'],
    ['operations/notify','POST'],['support/chats/1','PATCH']]) await call(path,method,403);
});
