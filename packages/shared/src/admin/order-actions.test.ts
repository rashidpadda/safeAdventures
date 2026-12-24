import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertContract } from './contract-checks.test';
import {
  cancelOrderRequestSchema,
  cancelOrderResponseSchema,
  orderNoteRequestSchema,
  orderNoteResponseSchema,
  pickupRequestSchema,
  pickupResponseSchema,
  resendVoucherRequestSchema,
  resendVoucherResponseSchema,
} from './order-actions';

test('a cancellation needs a reason and may name a whole refund', () => {
  assertContract(cancelOrderRequestSchema, { reason: 'Guest asked', refundMinor: 0 }, [
    'refundMinor',
  ]);
  for (const reason of ['', '   ', 'x'.repeat(501)]) {
    assert.equal(cancelOrderRequestSchema.safeParse({ reason }).success, false);
  }
});

test('the cancel answer says what happened and what was refunded', () => {
  assertContract(cancelOrderResponseSchema, { status: 'refunded', refundMinor: 12900 });
});

test('pickup, note and voucher messages are strict', () => {
  const pickup = { pickup: 'Test Hotel', requests: 'Child seat' };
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
