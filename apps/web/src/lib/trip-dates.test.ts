import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  daysToGo,
  dubaiToday,
  refundPreview,
  tripGroup,
  tripStart,
  type TripOrder,
} from './trip-dates.ts';

const free = { kind: 'free_until_hours', hours: 24 } as const;
const order = (patch: Partial<TripOrder> = {}, date = '2027-01-09', slot = '14:30'): TripOrder => ({
  status: 'confirmed',
  paymentMode: 'online',
  items: [{ date, slot, lineTotalMinor: 12900, cancellation: free }],
  totals: { totalMinor: 12900 },
  ...patch,
});

test('a trip starts at its Dubai wall-clock time', () => {
  assert.equal(tripStart('2027-01-09', '14:30')?.toISOString(), '2027-01-09T10:30:00.000Z');
  assert.equal(tripStart('2027-01-09', '2pm'), null);
  assert.equal(tripStart('bad', '14:30'), null);
});

test('Dubai today: 21:00 UTC is already tomorrow in Dubai', () => {
  assert.equal(dubaiToday(new Date('2027-01-01T21:00:00Z')), '2027-01-02');
  assert.equal(dubaiToday(new Date('2027-01-01T19:59:00Z')), '2027-01-01');
});

test('days to go count calendar days in Dubai, not hours', () => {
  assert.equal(daysToGo('2027-01-09', new Date('2027-01-01T10:00:00Z')), 8);
  // 21:30 UTC on the 1st is 01:30 on the 2nd in Dubai.
  assert.equal(daysToGo('2027-01-09', new Date('2027-01-01T21:30:00Z')), 7);
  assert.equal(daysToGo('2027-01-09', new Date('2027-01-09T05:00:00Z')), 0);
  assert.equal(daysToGo('2027-01-09', new Date('2027-01-10T05:00:00Z')), -1);
  assert.equal(daysToGo('nope', new Date()), null);
});

test('upcoming until the last trip starts, then completed', () => {
  const before = new Date('2027-01-09T10:29:00Z');
  const after = new Date('2027-01-09T10:31:00Z');
  assert.equal(tripGroup(order(), before), 'upcoming');
  assert.equal(tripGroup(order(), after), 'completed');
});

test('cancelled, refunded and unpaid orders', () => {
  const now = new Date('2027-01-01T00:00:00Z');
  assert.equal(tripGroup(order({ status: 'cancelled' }), now), 'cancelled');
  assert.equal(tripGroup(order({ status: 'refunded' }), now), 'cancelled');
  assert.equal(tripGroup(order({ status: 'pending_payment' }), now), 'hidden');
  assert.equal(tripGroup(order({ status: 'failed' }), now), 'hidden');
});

test('refund preview: full refund inside the free window', () => {
  const p = refundPreview(order(), new Date('2027-01-05T00:00:00Z'));
  assert.deepEqual(p, { allowed: true, refundMinor: 12900, unpaid: false, known: true });
});

test('refund preview: outside the window cancellation is not allowed', () => {
  const p = refundPreview(order(), new Date('2027-01-08T20:00:00Z'));
  assert.equal(p.allowed, false);
  assert.equal(p.refundMinor, 0);
});

test('refund preview: pay on the day refunds nothing, partial policy refunds a share', () => {
  const unpaid = refundPreview(
    order({ paymentMode: 'pay_on_arrival' }),
    new Date('2027-01-05T00:00:00Z'),
  );
  assert.equal(unpaid.allowed, true);
  assert.equal(unpaid.refundMinor, 0);
  assert.equal(unpaid.unpaid, true);
  const partial = order();
  partial.items[0].cancellation = { kind: 'partial', hours: 48, percent: 50 };
  assert.equal(refundPreview(partial, new Date('2027-01-05T00:00:00Z')).refundMinor, 6450);
});

test('refund preview: a trip without its policy is unknown, never "allowed"', () => {
  const o = order();
  delete o.items[0].cancellation;
  const p = refundPreview(o, new Date('2027-01-05T00:00:00Z'));
  assert.equal(p.known, false);
  assert.equal(p.allowed, false);
});
