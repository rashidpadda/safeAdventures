import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  cancelActionFor,
  ORDER_SOURCES,
  ORDER_STATUSES,
  PAYMENT_MODES,
  PAYMENT_PROVIDERS,
  PAYMENT_STATUSES,
  paidMinorOf,
  refundableMinorOf,
  type CancelAction,
  type OrderStatus,
} from './orders';

const expected: Record<OrderStatus, CancelAction | null> = {
  pending_payment: 'cancel',
  failed: 'cancel',
  paid: 'cancelAndRefund',
  confirmed: 'cancelAndRefund',
  cancelled: null,
  refunded: null,
  partially_refunded: null,
};

for (const status of ORDER_STATUSES) {
  test(`a ${status} order offers ${expected[status] ?? 'no cancellation'}`, () => {
    assert.equal(cancelActionFor(status), expected[status]);
  });
}

test('a status this code does not know offers nothing', () => {
  for (const status of ['disputed', '', 'toString', 'constructor']) {
    assert.equal(cancelActionFor(status), null, status);
  }
});

test('the value lists are the ones the API stores today', () => {
  assert.deepEqual(ORDER_SOURCES, ['web']);
  assert.deepEqual(PAYMENT_MODES, ['online', 'pay_on_arrival']);
  assert.deepEqual(PAYMENT_PROVIDERS, ['stripe', 'pay_on_arrival', 'dev']);
  assert.deepEqual(PAYMENT_STATUSES, [
    'requires_action',
    'due',
    'paid',
    'failed',
    'cancelled',
    'refunded',
    'partially_refunded',
  ]);
});

test('paid is the money that was taken; refundable is what has not gone back', () => {
  const payments = [
    { status: 'failed', amountMinor: 500 },
    { status: 'partially_refunded', amountMinor: 500 },
  ] as const;
  assert.equal(paidMinorOf(payments), 500);
  assert.equal(refundableMinorOf({ payments, refundedMinor: 200 }), 300);
  assert.equal(refundableMinorOf({ payments, refundedMinor: 900 }), 0);
});

test('money that is only due or was cancelled was never taken', () => {
  for (const status of ['requires_action', 'due', 'failed', 'cancelled'] as const) {
    assert.equal(paidMinorOf([{ status, amountMinor: 500 }]), 0, status);
  }
  assert.equal(
    refundableMinorOf({ payments: [{ status: 'refunded', amountMinor: 500 }], refundedMinor: 500 }),
    0,
  );
});
