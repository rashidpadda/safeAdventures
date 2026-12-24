import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ORDER_STATUSES, PAYMENT_STATUSES } from '@safeadventures/shared';
import { paymentLabel, statusViewOf } from './status-view.ts';

const today = '2027-01-10';
const row = {
  status: 'confirmed' as const,
  pickup: 'Test Hotel',
  items: [{ date: '2027-01-12' }],
};
const label = (change: object) => statusViewOf({ ...row, ...change }, today).label;

test('a booking says what needs attention first', () => {
  assert.equal(label({}), 'Confirmed');
  assert.equal(label({ pickup: '' }), 'Needs hotel');
  assert.equal(label({ items: [{ date: '2027-01-02' }] }), 'Completed');
  assert.equal(label({ status: 'paid' }), 'Awaiting confirmation');
  assert.equal(label({ status: 'pending_payment', pickup: '' }), 'Pending payment');
});

test('every status and payment state has its own words', () => {
  for (const status of ORDER_STATUSES) assert.ok(label({ status }), status);
  for (const state of PAYMENT_STATUSES) assert.ok(paymentLabel(state), state);
  assert.equal(paymentLabel(null), 'No payment');
});
