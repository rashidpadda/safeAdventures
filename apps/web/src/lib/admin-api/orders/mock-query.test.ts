import assert from 'node:assert/strict';
import { test } from 'node:test';
import { orderListQuerySchema, orderListSchema } from '@safeadventures/shared';
import { createOrderFixtures } from './fixtures.ts';
import { queryOrders } from './mock-query.ts';

const now = new Date('2027-01-10T08:00:00Z');
const orders = createOrderFixtures(now);
const list = (query: Record<string, unknown> = {}) =>
  queryOrders(orders, orderListQuerySchema.parse(query), now);

test('a page of the list follows the contract', () => {
  const first = list();
  assert.deepEqual(orderListSchema.parse(first), first);
  assert.equal(first.items.length, 25);
  assert.equal(first.total, orders.length);
  assert.equal(list({ page: 2 }).items.length, orders.length - 25);
});

test('each tab count equals what the tab shows', () => {
  const { counts } = list();
  for (const [tab, count] of Object.entries(counts)) {
    assert.equal(list({ tab, pageSize: 100 }).total, count, tab);
  }
  assert.ok(counts.upcoming > 0 && counts.pending > 0 && counts.needs_pickup > 0);
  assert.ok(counts.completed > 0 && counts.cancelled > 0);
});

test('search finds a reference, a name or a phone number, ignoring case', () => {
  for (const q of ['sa-test0002', 'test guest 02', '+000000000002']) {
    assert.deepEqual(
      list({ q }).items.map((item) => item.reference),
      ['SA-TEST0002'],
      q,
    );
  }
  assert.equal(list({ q: 'ضيف' }).total, 1);
  assert.equal(list({ q: 'nobody' }).total, 0);
});

test('the tab counts follow the other filters', () => {
  const found = list({ q: 'SA-TEST0003' });
  assert.equal(found.counts.all, 1);
  assert.equal(found.counts.pending, 1);
});

test('trips can be narrowed by date and by tour', () => {
  const narrowed = list({ tripFrom: '2027-01-13', tripTo: '2027-01-13', pageSize: 100 });
  assert.ok(narrowed.total > 0);
  for (const row of narrowed.items) {
    assert.ok(row.items.some((item) => item.date === '2027-01-13'));
  }
  const balloon = orders[0]?.items[1]?.productId;
  assert.equal(list({ productId: balloon }).total, 1);
});

test('sorting works both ways and by trip date and total', () => {
  const newest = list().items.map((item) => item.bookedAt);
  assert.deepEqual(newest, [...newest].sort().reverse());
  const oldest = list({ sort: 'bookedAt' }).items.map((item) => item.bookedAt);
  assert.deepEqual(oldest, [...oldest].sort());
  const totals = list({ sort: 'total' }).items.map((item) => item.totalMinor);
  assert.deepEqual(
    totals,
    [...totals].sort((a, b) => a - b),
  );
  const trips = list({ sort: 'tripDate', pageSize: 100 }).items.map(
    (item) => item.items.map((trip) => trip.date).sort()[0],
  );
  assert.deepEqual(trips, [...trips].sort());
});

test('a booking with two trips lists its guests once', () => {
  const row = list({ q: 'SA-TEST0001' }).items[0];
  assert.equal(row?.items.length, 2);
  assert.deepEqual(row?.pax, { adult: 2, child: 1, infant: 0 });
});
