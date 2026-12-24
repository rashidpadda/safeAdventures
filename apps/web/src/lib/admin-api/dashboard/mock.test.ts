import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  dashboardSchema,
  gulfDate,
  permissionsFor,
  tourReportSchema,
} from '@safeadventures/shared';
import { createOrderFixtures } from '../orders/fixtures.ts';
import { createMockDashboardClient } from './mock.ts';

const now = () => new Date('2027-01-10T08:00:00Z');
const client = (role: 'owner' | 'reservations' = 'owner') =>
  createMockDashboardClient({
    now,
    delayMs: 0,
    scenario: () => 'normal',
    permissions: permissionsFor(role),
  });
const today = gulfDate(now());
const week = { from: '2027-01-04', to: '2027-01-10' };

async function dayOf(role?: 'reservations') {
  const result = await client(role).dashboard({ date: today });
  assert.ok(result.ok);
  return result.data;
}

test('the answers follow the contract', async () => {
  dashboardSchema.parse(await dayOf());
  const report = await client().tourReport(week);
  assert.ok(report.ok);
  tourReportSchema.parse(report.data);
});

test('revenue is the money taken today: an unpaid pay-on-arrival booking is not in it', async () => {
  const data = await dayOf();
  const booked = createOrderFixtures(now()).filter((o) => gulfDate(new Date(o.bookedAt)) === today);
  assert.ok(
    booked.some((o) => o.paymentState === 'due'),
    'one is pay on arrival',
  );
  const taken = booked
    .filter((o) => o.paymentState === 'paid' || o.paymentState === 'refunded')
    .reduce((sum, o) => sum + o.totals.totalMinor, 0);
  assert.equal(data.revenueMinor, taken);
  assert.ok(data.departures.length > 0);
});

test('refunds are counted on the day they went back', async () => {
  const data = await dayOf();
  const [refunded] = createOrderFixtures(now()).filter((o) => o.refundedMinor > 0);
  assert.equal(data.refundsCount, 1);
  assert.equal(data.refundsMinor, refunded?.refundedMinor);
});

test('without reports.read there is no money in the answer, and no report', async () => {
  const data = await dayOf('reservations');
  for (const key of [
    'revenueMinor',
    'revenueSameDayLastWeekMinor',
    'refundsMinor',
    'currency',
  ] as const) {
    assert.equal(key in data, false, key);
  }
  assert.ok(data.departures.length > 0);
  assert.deepEqual(await client('reservations').tourReport(week), {
    ok: false,
    error: 'forbidden',
  });
});

test('a day with no departures still answers', async () => {
  const result = await client().dashboard({ date: '2028-05-01' });
  assert.ok(result.ok);
  assert.deepEqual(result.data.departures, []);
});

test('forced states and bad queries are errors', async () => {
  const failing = createMockDashboardClient({
    now,
    delayMs: 0,
    scenario: () => 'error',
    permissions: [],
  });
  assert.deepEqual(await failing.dashboard({ date: today }), { ok: false, error: 'unknown' });
  assert.deepEqual(await client().dashboard({ date: 'today' }), { ok: false, error: 'refused' });
});
