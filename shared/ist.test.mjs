import test from 'node:test';
import assert from 'node:assert/strict';
import {when,periodId,fromInputIST,inputIST} from './ist.mjs';
test('IST midnight and noon do not depend on device timezone',()=>{
  assert.equal(when('2026-12-16T18:30:00Z'),'17/12/2026 12:00:00 AM');
  assert.equal(when('2026-12-17T12:00:01+05:30'),'17/12/2026 12:00:01 PM');
  assert.equal(when('2026-12-16 18:29:59'),'16/12/2026 11:59:59 PM');
  assert.equal(when(null),'—');
  assert.equal(periodId(0),'19700101053000');
});
test('publishing forms round-trip through UTC',()=>{
  const value='2026-12-16T18:30:42.000Z';
  assert.equal(inputIST(value),'2026-12-17T00:00:42');
  assert.equal(fromInputIST(inputIST(value)),value);
});
