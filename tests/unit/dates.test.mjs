import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { easternDay, formatCommentStamp, formatDate, formatDateTime } from '../../src/lib/dates.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const NYE_RECAP = '2027-01-01T02:20:00.000Z';

describe('formatDate', () => {
  it('shows the NYE recap on December 31 Eastern, not January 1 UTC', () => {
    assert.equal(formatDate(new Date(NYE_RECAP)), 'Dec 31, 2026');
    assert.equal(formatDate(new Date('2027-01-01T02:20:00Z')), 'Dec 31, 2026');
  });

  it('rolls evening Eastern posts back from the UTC calendar day', () => {
    assert.equal(formatDate(new Date('2026-12-27T02:20:00.000Z')), 'Dec 26, 2026');
  });

  it('keeps a date-only front matter day instead of shifting it to Eastern evening', () => {
    assert.equal(formatDate(new Date('2026-11-30')), 'Nov 30, 2026');
    assert.equal(formatDate(new Date('2026-11-30T00:00:00.000Z')), 'Nov 30, 2026');
  });

  it('uses Eastern daylight time in summer', () => {
    // 11:30pm Eastern on June 30, 2026.
    assert.equal(formatDate(new Date('2026-07-01T03:30:00.000Z')), 'Jun 30, 2026');
  });

  it('does not follow the process timezone', () => {
    const script = `import { formatDate } from './src/lib/dates.ts';
      console.log(formatDate(new Date(${JSON.stringify(NYE_RECAP)})));`;
    for (const tz of ['UTC', 'America/Los_Angeles', 'Pacific/Honolulu', 'Asia/Tokyo']) {
      const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
        cwd: ROOT,
        env: { ...process.env, TZ: tz },
        encoding: 'utf8',
      });
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stdout.trim(), 'Dec 31, 2026', tz);
    }
  });
});

describe('easternDay', () => {
  it('groups the NYE recap on the Eastern calendar day', () => {
    assert.equal(easternDay(new Date(NYE_RECAP)), '2026-12-31');
  });
});

describe('formatCommentStamp', () => {
  const now = new Date('2027-01-01T03:00:00.000Z'); // 10:00pm Eastern on Dec 31

  it('shows Eastern clock time for a comment from the same Eastern day', () => {
    assert.equal(formatCommentStamp('2027-01-01T02:20:00.000Z', now), '9:20 PM');
  });

  it('includes the Eastern date when the comment is from another day', () => {
    assert.equal(formatCommentStamp('2026-12-31T02:20:00.000Z', now), 'Dec 30, 9:20 PM');
  });
});

describe('formatDateTime', () => {
  it('prints moderation timestamps in Eastern', () => {
    assert.match(formatDateTime(NYE_RECAP), /Dec 31, 2026/);
    assert.match(formatDateTime(NYE_RECAP), /9:20/);
  });
});
