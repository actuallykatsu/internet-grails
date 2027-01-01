import { it } from 'node:test';
import assert from 'node:assert/strict';
import { copyrightYear } from '../../src/lib/copyright.ts';

it('copyright year changes at midnight Eastern', () => {
  assert.equal(copyrightYear(new Date('2028-01-01T04:59:59Z')), '2027');
  assert.equal(copyrightYear(new Date('2028-01-01T05:00:00Z')), '2028');
});
