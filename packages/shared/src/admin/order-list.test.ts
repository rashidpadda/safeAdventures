import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertContract } from './contract-checks.test';
import { orderExportQuerySchema, orderListQuerySchema, orderListSchema } from './order-list';

const ID = '64b000000000000000000001';
const sample = {
  items: [
    {
      id: ID,
      reference: 'SA-TEST0001',
      bookedAt: '2027-01-02T09:30:00.000Z',
      guestName: 'Test Guest 01',
      pax: { adult: 2, child: 1, infant: 0 },
      items: [{ title: 'Test Safari', variant: 'Standard', date: '2027-01-10', slot: '14:30' }],
      pickup: 'Test Hotel',
      source: 'web',
      currency: 'AED',
      totalMinor: 38700,
      paymentMode: 'online',
      paymentState: 'paid',
      status: 'confirmed',
    },
  ],
  total: 1,
  page: 1,
  pageSize: 25,
  counts: { all: 1, upcoming: 1, pending: 0, needs_pickup: 0, completed: 0, cancelled: 0 },
};

test('the order list is strict and its amounts are whole', () => {
  assertContract(orderListSchema, sample);
});

test('an order with no payment record has no payment state', () => {
  const items = sample.items.map((item) => ({ ...item, paymentState: null }));
  assert.ok(orderListSchema.safeParse({ ...sample, items }).success);
});

test('the list query has defaults and refuses unknown filters and sorts', () => {
  assert.deepEqual(orderListQuerySchema.parse({}), {
    page: 1,
    pageSize: 25,
    tab: 'all',
    sort: '-bookedAt',
  });
  assert.ok(
    orderListQuerySchema.safeParse({
      q: 'SA-TEST',
      tab: 'needs_pickup',
      tripFrom: '2027-01-01',
      tripTo: '2027-01-31',
      productId: ID,
      source: 'web',
      sort: 'tripDate',
      page: '2',
    }).success,
  );
  for (const query of [
    { tab: 'late' },
    { sort: 'email' },
    { source: 'viator' },
    { colour: 'red' },
  ]) {
    assert.equal(orderListQuerySchema.safeParse(query).success, false, JSON.stringify(query));
  }
  assert.equal(
    orderListQuerySchema.safeParse({ tripFrom: '2027-02-01', tripTo: '2027-01-01' }).success,
    false,
  );
});

test('the export takes the same filters but no paging', () => {
  assert.ok(orderExportQuerySchema.safeParse({ tab: 'completed', q: 'x' }).success);
  assert.equal(orderExportQuerySchema.safeParse({ page: 2 }).success, false);
});
