const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const reuse = require('./config/connectionReuse');

test('quota pauses new connections while released connections remain usable', async t => {
  const pool = new EventEmitter();
  const connection = new EventEmitter();
  let attempts = 0;
  let now = 0;
  t.mock.method(Date, 'now', () => now);
  pool.getConnection = callback => {
    if (++attempts === 1) return callback({code:'ER_USER_LIMIT_REACHED'});
    pool.emit('acquire', connection);
    callback(null, connection);
  };
  reuse(pool);
  const get = () => new Promise((resolve,reject) =>
    pool.getConnection((error,db) => error ? reject(error) : resolve(db)));
  await assert.rejects(get(), {code:'ER_USER_LIMIT_REACHED'});
  await assert.rejects(get(), {code:'ER_USER_LIMIT_REACHED'});
  assert.equal(attempts, 1);
  pool.emit('release', connection);
  assert.equal(await get(), connection);
  now = 30001;
  assert.equal(await get(), connection);
  assert.equal(attempts, 3);
});
