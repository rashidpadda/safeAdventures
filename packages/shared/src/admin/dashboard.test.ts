import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertContract } from './contract-checks.test';
import { dashboardQuerySchema, dashboardSchema } from './dashboard';

const ID = '64b000000000000000000001';
const sample = {
  date: '2027-01-10',
  currency: 'AED',
  revenueMinor: 1842000,
  revenueSameDayLastWeekMinor: 1645000,
  newBookings: 3,
  bySource: [{ source: 'web', bookings: 3 }],
  guestsToday: 6,
  departures: [
    {
      time: '14:30',
      productId: ID,
      title: 'Test Safari',
      variant: 'Standard',
      guests: 6,
      booked: 6,
      capacity: 40,
    },
  ],
  refundsMinor: 12900,
  refundsCount: 1,
  attention: [
    { type: 'payment_failed', orderId: ID, reference: 'SA-TEST0001', text: 'Card declined' },
    { type: 'no_pickup', orderId: ID, reference: 'SA-TEST0002', text: 'No pickup given' },
    { type: 'partner_application', text: 'Test Company 01 applied' },
  ],
};
const MONEY = ['revenueMinor', 'revenueSameDayLastWeekMinor', 'refundsMinor', 'currency'];

test('the dashboard answer is strict and its amounts are whole', () => {
  assertContract(dashboardSchema, sample, MONEY);
});

test('without reports.read the money fields are simply absent', () => {
  const hidden = Object.fromEntries(Object.entries(sample).filter(([key]) => !MONEY.includes(key)));
  assert.ok(dashboardSchema.safeParse(hidden).success);
});

test('only real sources and attention kinds are accepted', () => {
  const bySource = [{ source: 'whatsapp', bookings: 1 }];
  assert.equal(dashboardSchema.safeParse({ ...sample, bySource }).success, false);
  const attention = [{ type: 'late_pickup', text: 'x' }];
  assert.equal(dashboardSchema.safeParse({ ...sample, attention }).success, false);
});

test('the query names a real day', () => {
  assert.deepEqual(dashboardQuerySchema.parse({ date: '2027-01-10' }), { date: '2027-01-10' });
  for (const query of [{}, { date: '2027-02-30' }, { date: '2027-01-10', extra: 1 }]) {
    assert.equal(dashboardQuerySchema.safeParse(query).success, false, JSON.stringify(query));
  }
});
