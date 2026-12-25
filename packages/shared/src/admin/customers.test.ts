import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertContract } from './contract-checks.test';
import {
  customerDetailSchema,
  customerExportQuerySchema,
  customerListQuerySchema,
  customerListSchema,
} from './customers';

const ID = '64b000000000000000000001';
const at = '2027-01-02T09:30:00.000Z';
const customer = {
  id: 'a'.repeat(64),
  name: 'Test Guest 01',
  email: 'guest01@example.test',
  phone: '+000000000000',
  bookings: 2,
  currency: 'AED',
  spendMinor: 77400,
  lastTrip: '2026-12-01',
  nextTrip: null,
  source: 'web',
};

const summary = {
  customers: 1,
  newThisMonth: 0,
  returningPercent: 100,
  averageSpendMinor: null,
};

test('customer list and detail are strict and their amounts whole', () => {
  assertContract(customerListSchema, {
    items: [customer],
    total: 1,
    page: 1,
    pageSize: 25,
    summary,
  });
  assertContract(customerDetailSchema, {
    ...customer,
    orders: [
      { id: ID, reference: 'SA-TEST0001', bookedAt: at, status: 'confirmed', totalMinor: 38700 },
    ],
  });
});

test('a customer id is opaque: an email address is refused', () => {
  const row = { ...customer, id: customer.email };
  const list = { items: [row], total: 1, page: 1, pageSize: 25, summary };
  assert.equal(customerListSchema.safeParse(list).success, false);
});

test('segments are the three that real data can answer', () => {
  for (const segment of ['all', 'upcoming', 'returning']) {
    assert.ok(customerListQuerySchema.safeParse({ segment }).success);
  }
  assert.equal(customerListQuerySchema.safeParse({ segment: 'vip' }).success, false);
  assert.ok(customerExportQuerySchema.safeParse({ q: 'test' }).success);
  assert.equal(customerExportQuerySchema.safeParse({ page: 2 }).success, false);
});

test('customers are sorted by next trip unless spend is asked for', () => {
  assert.equal(customerListQuerySchema.parse({}).sort, 'nextTrip');
  assert.equal(customerListQuerySchema.parse({ sort: '-spend' }).sort, '-spend');
  assert.equal(customerListQuerySchema.safeParse({ sort: 'name' }).success, false);
});
