import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertContract } from './contract-checks.test';
import {
  CANCEL_REFUSALS,
  cancelOrderRequestSchema,
  cancelOrderResponseSchema,
  orderNoteRequestSchema,
  orderNoteResponseSchema,
  PICKUP_REFUSALS,
  pickupRequestSchema,
  pickupResponseSchema,
  resendVoucherRequestSchema,
  resendVoucherResponseSchema,
} from './order-actions';

test('a cancellation always names its reason and its refund', () => {
  // No default: a client that forgets the amount must not refund everything.
  assertContract(cancelOrderRequestSchema, { reason: 'Guest asked', refundMinor: 0 });
  for (const reason of ['', '   ', 'x'.repeat(501)]) {
    assert.equal(cancelOrderRequestSchema.safeParse({ reason, refundMinor: 0 }).success, false);
  }
});

test('the cancel answer says what happened and what was refunded', () => {
  assertContract(cancelOrderResponseSchema, { status: 'refunded', refundMinor: 12900 });
});

test('pickup, note and voucher messages are strict', () => {
  const pickup = {
    pickup: 'Test Hotel',
    requests: 'Child seat',
    updatedAt: '2027-01-05T10:00:00.000Z',
  };
  assertContract(pickupRequestSchema, pickup);
  assertContract(pickupResponseSchema, pickup);
  assertContract(orderNoteRequestSchema, { text: 'Called the guest' });
  assertContract(orderNoteResponseSchema, { ok: true });
  assertContract(resendVoucherRequestSchema, {});
  assertContract(resendVoucherResponseSchema, { sent: false });
  assert.equal(
    pickupRequestSchema.safeParse({ ...pickup, pickup: 'x'.repeat(201) }).success,
    false,
  );
  assert.equal(orderNoteRequestSchema.safeParse({ text: 'x'.repeat(501) }).success, false);
});

test('a pickup change says which version of the booking it was made on', () => {
  const change = { pickup: 'Test Hotel', requests: '' };
  assert.equal(pickupRequestSchema.safeParse(change).success, false);
  assert.equal(pickupRequestSchema.safeParse({ ...change, updatedAt: 'yesterday' }).success, false);
  assert.deepEqual(PICKUP_REFUSALS, ['version_conflict']);
});

test('the reasons a cancellation can be refused for are named', () => {
  assert.deepEqual(CANCEL_REFUSALS, [
    'refund_too_high',
    'cancel_in_progress',
    'order_closed',
    'provider_failed',
    'refund_reconciled',
  ]);
});
