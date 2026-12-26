import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paymentsCsv } from './payment-csv';
import type { PaymentRow } from './payments';

const row = (change: Partial<PaymentRow>): PaymentRow => ({
  id: '64b000000000000000000001',
  createdAt: '2027-03-01T22:00:00.000Z',
  orderId: '64b000000000000000000002',
  reference: 'SA-TEST',
  guestName: 'Test Guest',
  provider: 'stripe',
  type: 'payment',
  currency: 'AED',
  amountMinor: 10500,
  status: 'paid',
  refundableMinor: 0,
  ...change,
});
const line = (change: Partial<PaymentRow>) =>
  paymentsCsv([row(change)])
    .trim()
    .split('\r\n')[1];

test('money in carries its VAT, on the Gulf day it moved', () => {
  assert.equal(
    line({}),
    '"2027-03-02","SA-TEST","Test Guest","stripe","payment","105.00","5.00","paid"',
  );
});

test('a refund is negative with negative VAT (OQ18)', () => {
  assert.ok(line({ type: 'refund', status: 'refunded' })?.includes('"-105.00","-5.00"'));
});

test('money never taken has no VAT figure', () => {
  for (const status of ['due', 'failed', 'cancelled', 'requires_action'] as const) {
    assert.ok(line({ status })?.includes('"105.00",""'), status);
  }
});
