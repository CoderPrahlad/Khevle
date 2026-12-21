const test = require('node:test');
const assert = require('node:assert/strict');
const pool = require('./config/db');
const {debitStake,creditInvite,splitStake} = require('./services/rewards');
const vip = require('./services/vip');

function fixture() {
  const wallets = {1:{id:1,balance:90,bonus_balance:0},2:{id:2,balance:0,bonus_balance:0}};
  const entries = [];
  const db = {
    beginTransaction(){}, commit(){}, rollback(){}, release(){},
    async query(sql,p) {
      if (sql.startsWith('INSERT INTO referrals')) return [];
      if (sql.includes('FROM wallets')) return [[wallets[p[0]]]];
      if (sql.startsWith('SELECT txn_id')) return [entries.filter(e=>e.claimKey===p[0])];
      if (sql.startsWith('UPDATE wallets')) {
        wallets[p[1]][sql.includes('bonus_balance')?'bonus_balance':'balance'] = p[0];
        return [];
      }
      if (sql.startsWith('INSERT INTO wallet_ledger')) {
        entries.push({claimKey:p[1],user_id:p[3],bucket:p[4],amount:p[7],balance_after:p[8]});
        return [];
      }
      if (sql.includes('turnover')) return [[{exp:800000,prior:800000,turnover:10000}]];
      if (sql.includes('AS claimKey')) return [entries];
      throw Error(sql);
    }
  };
  return {db,wallets,entries};
}

test('invite cash and restricted welcome credit stay separate',async()=>{
  const {db,wallets}=fixture();
  await creditInvite(db,2,1);
  assert.equal(wallets[2].balance,15);
  assert.equal(wallets[1].balance,90);
  assert.equal(wallets[1].bonus_balance,50);
  await debitStake(db,1,100,1,'test',false);
  assert.equal(wallets[1].balance,0);
  assert.equal(wallets[1].bonus_balance,40);
  await assert.rejects(debitStake(db,1,1,2,'test',false),/Insufficient/);
  assert.equal(wallets[1].bonus_balance,40);
});
test('stake split uses paise and respects the cap',()=>{
  for (const [amount,available,cash,bonus] of [[100,50,90,10],[100,3,97,3],[100,0,100,0],[1,50,.9,.1],[1,.03,.97,.03]]) {
    assert.deepEqual(splitStake(amount,available),{cash,bonus});
  }
});
test('demo viewer only spends demo funds', async()=>{
  const {db,wallets}=fixture();
  wallets[1].bonus_balance=10;
  await debitStake(db,1,10,1,'test',true);
  assert.equal(wallets[1].balance,90);
  assert.equal(wallets[1].bonus_balance,0);
});
test('monthly IST boundary and VIP thresholds',()=>{
  const time=Date.parse('2026-12-31T20:30:00Z');
  assert.equal(vip.cycle(time-1).key,'2026-12');
  assert.equal(vip.cycle(time).key,'2027-01');
  assert.equal(vip.tierFor(799999.99).id,3);
  assert.equal(vip.tierFor(800000).id,4);
});
test('VIP rewards credit cash once and include previous cycle rebate',async t=>{
  const {db,wallets}=fixture();
  t.mock.method(pool,'getConnection',async()=>db);
  const key='vip:monthly:1:'+vip.cycle(Date.now()).key;
  await vip.claim(1,key);
  assert.equal(wallets[1].balance,990);
  await assert.rejects(vip.claim(1,key),/already received/);
  await vip.claim(1,'vip:level:1:1');
  await assert.rejects(vip.claim(1,'vip:level:1:1'),/already received/);
  assert.equal(wallets[1].balance,1059);
  assert.equal(wallets[1].bonus_balance,0);
});
test.after(() => pool.end());
