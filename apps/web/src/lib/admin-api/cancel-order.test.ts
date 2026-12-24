import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cancelResultFrom } from './cancel-order.ts';

test('a cancellation reports the status and refund the API returns', () => {
  assert.deepEqual(cancelResultFrom(201, { status: 'refunded', refundMinor: 12900 }), {
    ok: true,
    status: 'refunded',
    refundMinor: 12900,
  });
  assert.deepEqual(cancelResultFrom(201, { status: 'cancelled', refundMinor: 0 }), {
    ok: true,
    status: 'cancelled',
    refundMinor: 0,
  });
});

test('an order that was already closed comes back without an amount', () => {
  assert.deepEqual(cancelResultFrom(201, { id: 'o1', status: 'refunded' }), {
    ok: true,
    status: 'refunded',
    refundMinor: null,
  });
});

test('an API refusal means nothing was cancelled', () => {
  for (const httpStatus of [401, 403, 404, 409]) {
    assert.deepEqual(cancelResultFrom(httpStatus, {}), { ok: false, reason: 'refused' });
  }
});

test('a server error or an unreadable success is reported as unknown', () => {
  assert.deepEqual(cancelResultFrom(500, {}), { ok: false, reason: 'unknown' });
  assert.deepEqual(cancelResultFrom(201, null), { ok: false, reason: 'unknown' });
  assert.deepEqual(cancelResultFrom(200, { refundMinor: 5 }), { ok: false, reason: 'unknown' });
});
