import assert from 'node:assert/strict';
import { test } from 'node:test';
import { holdRemaining } from './hold-remaining.ts';

const now = new Date('2026-01-08T10:00:00Z');

test('counts down in minutes (rounded up) and seconds', () => {
  const r = holdRemaining('2026-01-08T10:14:30Z', now);
  assert.equal(r.expired, false);
  assert.equal(r.minutes, 15);
  assert.equal(r.seconds, 30);
  assert.equal(r.totalSeconds, 870);
});

test('exactly on the minute shows that many minutes with 0 seconds', () => {
  const r = holdRemaining('2026-01-08T10:14:00Z', now);
  assert.deepEqual([r.minutes, r.seconds], [14, 0]);
});

test('the last second still counts as one minute left', () => {
  const r = holdRemaining('2026-01-08T10:00:01Z', now);
  assert.deepEqual([r.expired, r.minutes, r.seconds], [false, 1, 1]);
});

test('at or past the end it is expired and never negative', () => {
  assert.equal(holdRemaining('2026-01-08T10:00:00Z', now).expired, true);
  const past = holdRemaining('2026-01-08T09:00:00Z', now);
  assert.deepEqual([past.expired, past.minutes, past.seconds, past.totalSeconds], [true, 0, 0, 0]);
});

test('a missing or invalid expiry counts as expired, never invents a deadline', () => {
  assert.equal(holdRemaining(undefined, now).expired, true);
  assert.equal(holdRemaining(null, now).expired, true);
  assert.equal(holdRemaining('not a date', now).expired, true);
});

test('accepts a Date', () => {
  assert.equal(holdRemaining(new Date('2026-01-08T10:02:00Z'), now).minutes, 2);
});
