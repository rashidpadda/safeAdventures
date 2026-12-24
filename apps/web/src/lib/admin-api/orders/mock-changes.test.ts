import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { OrderDetail } from '@safeadventures/shared';
import { createOrderFixtures } from './fixtures.ts';
import { cancelled } from './mock-changes.ts';

const now = new Date('2027-01-10T08:00:00Z');
const [order] = createOrderFixtures(now);
assert.ok(order);

type Status = OrderDetail['payments'][number]['status'];

/** The first sample order with these payment attempts, oldest first. */
function withPayments(...statuses: Status[]): OrderDetail {
  const [payment] = order?.payments ?? [];
  assert.ok(order && payment);
  return {
    ...order,
    payments: statuses.map((status) => ({ ...payment, status })),
    paymentState: statuses.at(-1) ?? null,
  };
}

function after(before: OrderDetail, refundMinor: number) {
  const result = cancelled(before, { reason: 'x', refundMinor }, now);
  assert.ok(result);
  const { payments, paymentState } = result.order;
  return { statuses: payments.map((payment) => payment.status), paymentState };
}

const total = order.totals.totalMinor;

test('a failed attempt is history: a refund never rewrites it', () => {
  assert.deepEqual(after(withPayments('failed', 'paid'), total), {
    statuses: ['failed', 'refunded'],
    paymentState: 'refunded',
  });
  assert.deepEqual(after(withPayments('failed', 'paid'), 100), {
    statuses: ['failed', 'partially_refunded'],
    paymentState: 'partially_refunded',
  });
});

test('keeping the money leaves captured and failed payments as they are', () => {
  assert.deepEqual(after(withPayments('failed', 'paid'), 0), {
    statuses: ['failed', 'paid'],
    paymentState: 'paid',
  });
});

test('payments that were still open are cancelled', () => {
  for (const open of ['requires_action', 'due'] as const) {
    assert.deepEqual(after(withPayments('failed', open), 0), {
      statuses: ['failed', 'cancelled'],
      paymentState: 'cancelled',
    });
  }
  assert.deepEqual(after(withPayments('paid', 'requires_action'), total), {
    statuses: ['refunded', 'cancelled'],
    paymentState: 'cancelled',
  });
});
