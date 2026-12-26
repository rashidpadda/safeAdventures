import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertContract } from './contract-checks.test';
import {
  paymentExportQuerySchema,
  paymentListQuerySchema,
  paymentListSchema,
  refundRequestSchema,
  refundResponseSchema,
} from './payments';

const ID = '64b000000000000000000001';
const list = {
  items: [
    {
      id: ID,
      createdAt: '2027-01-02T09:30:00.000Z',
      orderId: ID,
      reference: 'SA-TEST0001',
      guestName: 'Test Guest 01',
      provider: 'stripe',
      type: 'refund',
      currency: 'AED',
      amountMinor: 12900,
      status: 'refunded',
      refundableMinor: 0,
      pendingRefundMinor: 0,
      refundedMinor: 0,
    },
  ],
  total: 1,
  page: 1,
  pageSize: 25,
  totals: { collectedMinor: 38700, refundedMinor: 12900, dueMinor: 0 },
};

test('the payment list and its totals are strict', () => {
  assertContract(paymentListSchema, list);
});

test('the list filters by type, status and a forward date range', () => {
  assert.ok(paymentListQuerySchema.safeParse({ type: 'refund', status: 'refunded' }).success);
  assert.ok(paymentExportQuerySchema.safeParse({ from: '2027-01-01', to: '2027-01-31' }).success);
  for (const query of [{ type: 'payout' }, { from: '2027-02-01', to: '2027-01-01' }]) {
    assert.equal(paymentListQuerySchema.safeParse(query).success, false, JSON.stringify(query));
  }
});

test('a partial refund is a positive amount with a reason and a request key', () => {
  const request = {
    amountMinor: 5000,
    reason: 'Late pickup',
    idempotencyKey: '7f0c2a51-9a53-4a0e-8d2b-0c7c2f4b5e11',
  };
  assertContract(refundRequestSchema, request);
  assert.equal(refundRequestSchema.safeParse({ ...request, amountMinor: 0 }).success, false);
  assert.equal(refundRequestSchema.safeParse({ ...request, idempotencyKey: '1' }).success, false);
  assertContract(refundResponseSchema, { refundedMinor: 5000, paymentState: 'partially_refunded' });
});
