import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cancelUntil } from './cancel-until.ts';

test('24 hours before a 14:30 pickup is 14:30 the day before (Dubai time)', () => {
  const r = cancelUntil({ kind: 'free_until_hours', hours: 24 }, '2026-01-09', '14:30');
  assert.deepEqual([r?.date, r?.time], ['2026-01-08', '14:30']);
});

test('the window follows the policy hours: 48 and 72', () => {
  assert.equal(
    cancelUntil({ kind: 'free_until_hours', hours: 48 }, '2026-01-09', '14:30')?.date,
    '2026-01-07',
  );
  assert.equal(
    cancelUntil({ kind: 'free_until_hours', hours: 72 }, '2026-01-09', '14:30')?.date,
    '2026-01-06',
  );
});

test('crosses midnight and month ends', () => {
  const r = cancelUntil({ kind: 'free_until_hours', hours: 6 }, '2026-03-01', '04:00');
  assert.deepEqual([r?.date, r?.time], ['2026-02-28', '22:00']);
});

test('the instant is correct in UTC', () => {
  const r = cancelUntil({ kind: 'free_until_hours', hours: 24 }, '2026-01-09', '14:30');
  assert.equal(r?.at.toISOString(), '2026-01-08T10:30:00.000Z');
});

test('other policies, missing windows and bad input have no deadline', () => {
  assert.equal(cancelUntil({ kind: 'non_refundable' }, '2026-01-09', '14:30'), null);
  assert.equal(
    cancelUntil({ kind: 'partial', hours: 48, percent: 50 }, '2026-01-09', '14:30'),
    null,
  );
  assert.equal(cancelUntil({ kind: 'free_until_hours' }, '2026-01-09', '14:30'), null);
  assert.equal(cancelUntil({ kind: 'free_until_hours', hours: 0 }, '2026-01-09', '14:30'), null);
  assert.equal(cancelUntil(undefined, '2026-01-09', '14:30'), null);
  assert.equal(cancelUntil({ kind: 'free_until_hours', hours: 24 }, 'tomorrow', '14:30'), null);
  assert.equal(cancelUntil({ kind: 'free_until_hours', hours: 24 }, '2026-01-09', '2pm'), null);
});
