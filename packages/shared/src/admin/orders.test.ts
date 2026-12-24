import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cancelActionFor, ORDER_STATUSES, type CancelAction, type OrderStatus } from './orders';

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
