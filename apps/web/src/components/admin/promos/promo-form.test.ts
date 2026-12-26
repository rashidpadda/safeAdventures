import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Promo } from '@safeadventures/shared';
import { emptyPromoForm, newPromoOf, promoChangeOf, promoFormOf } from './promo-form.ts';

const stored: Promo = {
  id: 'a'.repeat(24),
  code: 'TESTGROUP',
  discount: { type: 'fixed', amountMinor: 8000 },
  minSpendMinor: 0,
  usageLimit: 100,
  perGuestLimit: null,
  isFirstBookingOnly: false,
  minPax: 4,
  productSlugs: ['test-safari'],
  usedCount: 5,
  isActive: true,
  updatedAt: '2027-01-01T10:00:00.000Z',
  validTo: '2027-01-31',
};

test('a new code is sent in fils, with empty conditions left out', () => {
  const form = { ...emptyPromoForm(), code: ' test50 ', value: '50.50', usageLimit: '10' };
  assert.deepEqual(newPromoOf(form), {
    request: {
      code: 'TEST50',
      discount: { type: 'fixed', amountMinor: 5050 },
      minSpendMinor: 0,
      usageLimit: 10,
      perGuestLimit: 1,
      isFirstBookingOnly: false,
      minPax: 1,
      productSlugs: [],
    },
    errors: {},
  });
});

test('wrong boxes are named, and nothing is sent', () => {
  const form = { ...emptyPromoForm(), code: 'a b', value: '0', usageLimit: '2.5', minPax: '' };
  const { request, errors } = newPromoOf({ ...form, isEveryTour: false });
  assert.equal(request, null);
  assert.deepEqual(Object.keys(errors).sort(), ['code', 'minPax', 'tours', 'usageLimit', 'value']);
  for (const value of ['101', '2.5', '-5']) {
    assert.ok(newPromoOf({ ...form, type: 'percent', value }).errors.value, value);
  }
  const backwards = { ...form, validFrom: '2027-02-01', validTo: '2027-01-01' };
  assert.ok(newPromoOf(backwards).errors.validTo);
});

test('an edit sends only what changed, and clears an emptied date', () => {
  const form = promoFormOf(stored);
  assert.equal(promoChangeOf(stored, form), null);
  assert.deepEqual(promoChangeOf(stored, { ...form, validTo: '', minPax: '2' })?.request, {
    updatedAt: stored.updatedAt,
    minPax: 2,
    validTo: null,
  });
  assert.deepEqual(promoChangeOf(stored, { ...form, isEveryTour: true })?.request, {
    updatedAt: stored.updatedAt,
    productSlugs: [],
  });
  assert.deepEqual(promoChangeOf(stored, { ...form, perGuestLimit: '2' })?.request, {
    updatedAt: stored.updatedAt,
    perGuestLimit: 2,
  });
});
