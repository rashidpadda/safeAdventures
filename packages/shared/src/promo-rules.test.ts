import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { promoDiscountMinor, promoProblem, type PromoRules } from './promo-rules';

const welcome: PromoRules = {
  type: 'percent',
  value: 10,
  minSpendMinor: 20000,
  usageLimit: 1000,
  usedCount: 0,
};
const line = (productSlug: string, subtotalMinor: number, guests = 2) => ({
  productSlug,
  subtotalMinor,
  guests,
});
const today = '2027-03-10';
const lines = [line('buggy', 30000)];
const problem = (promo: Partial<PromoRules>, context: object = {}) =>
  promoProblem({ ...welcome, ...promo }, { today, lines, ...context });

describe('a code stored before the new rules', () => {
  it('works as it did: over the minimum, on every tour', () => {
    assert.equal(problem({}), null);
    assert.equal(promoDiscountMinor(welcome, lines), 3000);
  });

  it('takes nothing off under its minimum spend', () => {
    assert.equal(problem({}, { lines: [line('buggy', 19999)] }), 'min_spend');
    assert.equal(promoDiscountMinor(welcome, [line('buggy', 19999)]), 0);
  });
});

describe('redemption rules', () => {
  it('refuses a paused, early, late or used up code', () => {
    assert.equal(problem({ isActive: false }), 'inactive');
    assert.equal(problem({ validFrom: '2027-03-11' }), 'not_started');
    assert.equal(problem({ validTo: '2027-03-09' }), 'expired');
    assert.equal(problem({ validFrom: today, validTo: today }), null);
    assert.equal(problem({ usageLimit: 5, usedCount: 5 }), 'used_up');
  });

  it('counts only the tours it is for', () => {
    const mixed = [line('buggy', 30000), line('safari', 50000)];
    const only = { ...welcome, productSlugs: ['safari'] };

    assert.equal(problem({ productSlugs: ['camel'] }), 'wrong_tour');
    assert.equal(promoDiscountMinor(only, mixed), 5000);
    // The minimum is judged on what it discounts.
    assert.equal(
      problem({ productSlugs: ['safari'] }, { lines: [line('buggy', 30000), line('safari', 100)] }),
      'min_spend',
    );
  });

  it('asks for enough guests on those tours', () => {
    assert.equal(problem({ minPax: 3 }), 'min_pax');
    assert.equal(problem({ minPax: 2 }), null);
  });

  it('judges the guest’s history only once the guest is known', () => {
    const rules = { perGuestLimit: 1, isFirstBookingOnly: true };

    assert.equal(problem(rules), null);
    assert.equal(problem(rules, { guest: { bookings: 0, uses: 0 } }), null);
    assert.equal(problem(rules, { guest: { bookings: 2, uses: 0 } }), 'not_first_booking');
    assert.equal(problem({ perGuestLimit: 2 }, { guest: { bookings: 5, uses: 2 } }), 'per_guest');
  });

  it('never takes more than the trips it is for', () => {
    const fixed: PromoRules = { type: 'fixed', value: 99999, usageLimit: 1, usedCount: 0 };
    assert.equal(promoDiscountMinor(fixed, lines), 30000);
    assert.equal(promoDiscountMinor({ ...welcome, value: 100 }, lines), 30000);
  });

  it('may not leave a total too small for a card, but may leave nothing (B52e)', () => {
    const off = (value: number) => problem({ type: 'fixed', value, minSpendMinor: 0 });

    assert.equal(off(29801), 'below_card_minimum');
    assert.equal(off(29999), 'below_card_minimum');
    assert.equal(off(29800), null);
    assert.equal(off(30000), null);
  });
});
