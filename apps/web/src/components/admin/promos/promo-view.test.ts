import assert from 'node:assert/strict';
import { test } from 'node:test';
import { discountText, inFilter, statusOf, validityText } from './promo-view.ts';

const promo = { isActive: true, usedCount: 1, usageLimit: 10 };
const today = '2027-01-15';

test('a code is judged by its switch, then its uses, then its dates', () => {
  assert.equal(statusOf({ ...promo, isActive: false }, today), 'off');
  assert.equal(statusOf({ ...promo, usedCount: 10 }, today), 'usedUp');
  assert.equal(statusOf({ ...promo, validFrom: '2027-02-01' }, today), 'scheduled');
  assert.equal(statusOf({ ...promo, validTo: '2027-01-14' }, today), 'ended');
  assert.equal(statusOf({ ...promo, validTo: today }, today), 'live');
});

test('discounts and validity read as words', () => {
  assert.equal(discountText({ type: 'percent', percent: 10 }), '10% off');
  assert.equal(discountText({ type: 'fixed', amountMinor: 5000 }), 'AED 50.00 off');
  assert.equal(validityText({}), 'No end date');
  assert.equal(validityText({ validTo: '2027-01-31' }), 'Until 31 Jan 2027');
  assert.equal(
    validityText({ validFrom: '2027-02-17', validTo: '2027-03-18' }),
    '17 Feb 2027 to 18 Mar 2027',
  );
});

test('the ended list holds codes past their dates or out of uses', () => {
  assert.ok(inFilter({ ...promo, validTo: '2027-01-01' }, 'ended', today));
  assert.ok(inFilter({ ...promo, usedCount: 10 }, 'ended', today));
  assert.ok(!inFilter(promo, 'ended', today));
  assert.ok(inFilter(promo, 'live', today));
});
