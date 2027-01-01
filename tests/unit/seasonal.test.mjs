import { it } from 'node:test';
import assert from 'node:assert/strict';
import { HOLIDAY, holidayActive } from '../../src/lib/holiday.ts';
import { nyeState, nyeDecorActive } from '../../src/lib/nye.ts';

it('all seasonal extras end at 11:00 AM Eastern on January 1, 2027', () => {
  const before = new Date('2027-01-01T10:59:00-05:00');
  const after = new Date('2027-01-01T11:00:00-05:00');
  assert.equal(holidayActive(before), HOLIDAY.enabled);
  assert.equal(nyeState(before).kind, 'celebrate');
  assert.equal(nyeDecorActive(before), true);
  for (const now of [after, new Date('2027-01-03T00:00:00-05:00')]) {
    assert.equal(holidayActive(now), false);
    assert.equal(nyeState(now).kind, 'hidden');
    assert.equal(nyeDecorActive(now), false);
  }
});
