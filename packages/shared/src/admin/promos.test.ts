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
const promo = { id: '64b000000000000000000001', ...create, usedCount: 2, isActive: true };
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
  assert.ok(updatePromoRequestSchema.safeParse({ isActive: false }).success);
  assert.equal(updatePromoRequestSchema.safeParse({}).success, false);
  assert.equal(updatePromoRequestSchema.safeParse({ code: 'NEW' }).success, false);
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
  assert.ok(updatePromoRequestSchema.safeParse({ perGuestLimit: null }).success);
});

test('the dates of a code can be removed', () => {
  assert.deepEqual(updatePromoRequestSchema.parse({ validFrom: null, validTo: null }), {
    validFrom: null,
    validTo: null,
  });
  // Only stored optional fields can be cleared.
  assert.equal(updatePromoRequestSchema.safeParse({ usageLimit: null }).success, false);
});
