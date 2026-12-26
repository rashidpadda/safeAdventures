import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertContract } from './contract-checks.test';
import {
  createPromoRequestSchema,
  promoListSchema,
  promoStatsQuerySchema,
  promoStatsSchema,
  updatePromoRequestSchema,
} from './promos';

const rules = {
  discount: { type: 'fixed', amountMinor: 5000 },
  minSpendMinor: 10000,
  usageLimit: 100,
  perGuestLimit: 1,
  isFirstBookingOnly: false,
  minPax: 1,
  productSlugs: ['test-safari'],
  validFrom: '2027-01-01',
  validTo: '2027-01-31',
};
const create = { code: 'TEST50', ...rules };
const updatedAt = '2027-01-01T10:00:00.000Z';
const promo = {
  id: '64b000000000000000000001',
  ...create,
  usedCount: 2,
  isActive: true,
  updatedAt,
};
const updates = (change: object) =>
  updatePromoRequestSchema.safeParse({ updatedAt, ...change }).success;
const DATES = ['validFrom', 'validTo'];

test('promo codes are strict', () => {
  assertContract(createPromoRequestSchema, create, DATES);
  assertContract(promoListSchema, [promo], DATES);
});

test('a discount is a percentage or an amount, never both', () => {
  const percent = { ...create, discount: { type: 'percent', percent: 10 } };
  assert.ok(createPromoRequestSchema.safeParse(percent).success);
  for (const discount of [
    { type: 'percent', percent: 101 },
    { type: 'percent', percent: 0 },
    { type: 'fixed', amountMinor: 0 },
    { type: 'fixed', amountMinor: 100, percent: 5 },
  ]) {
    assert.equal(createPromoRequestSchema.safeParse({ ...create, discount }).success, false);
  }
});

test('codes are capitals and dates run forwards; an update changes something', () => {
  for (const change of [{ code: 'a b' }, { validFrom: '2027-02-01', validTo: '2027-01-01' }]) {
    assert.equal(createPromoRequestSchema.safeParse({ ...create, ...change }).success, false);
  }
  assert.ok(updates({ isActive: false }));
  assert.equal(updates({}), false);
  assert.equal(updates({ code: 'NEW' }), false);
  // The stored version it was read at comes with every change.
  assert.equal(updatePromoRequestSchema.safeParse({ isActive: false }).success, false);
});

test('stats cover a number of days', () => {
  assert.deepEqual(promoStatsQuerySchema.parse({ days: '30' }), { days: 30 });
  assertContract(promoStatsSchema, {
    codes: [{ code: 'TEST50', redemptions: 2, discountMinor: 10000, revenueMinor: 50000 }],
    totals: { bookings: 10, bookingsWithCode: 2, discountMinor: 10000, revenueMinor: 50000 },
  });
});

test('a code may have no per-guest limit', () => {
  assert.ok(createPromoRequestSchema.safeParse({ ...create, perGuestLimit: null }).success);
  assert.ok(updates({ perGuestLimit: null }));
});

test('the dates of a code can be removed', () => {
  const cleared = { updatedAt, validFrom: null, validTo: null };
  assert.deepEqual(updatePromoRequestSchema.parse(cleared), cleared);
  // Only stored optional fields can be cleared.
  assert.equal(updates({ usageLimit: null }), false);
});
