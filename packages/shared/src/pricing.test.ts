import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { quotePrice, weekdayInDubai, type QuoteRequest } from './pricing';

const baseRules = [
  { paxType: 'adult' as const, amountMinor: 10000, priority: 0 },
  { paxType: 'child' as const, amountMinor: 7000, priority: 0 },
  { paxType: 'infant' as const, amountMinor: 0, priority: 0 },
  {
    paxType: 'adult' as const,
    amountMinor: 15000,
    priority: 10,
    validFrom: '2026-12-01',
    validTo: '2026-12-31',
  },
  { paxType: 'adult' as const, amountMinor: 18000, priority: 20, daysOfWeek: [6] },
];

function request(overrides: Partial<QuoteRequest> = {}): QuoteRequest {
  return {
    date: '2026-12-07',
    pax: { adult: 2, child: 1, infant: 1 },
    addons: [],
    kind: 'shared',
    minPax: 1,
    maxPax: 6,
    allowChild: true,
    allowInfant: true,
    rules: baseRules,
    addonsCatalog: [{ id: 'photo', priceMinor: 5000, perPax: true, maxQty: 2 }],
    promo: null,
    ...overrides,
  };
}

describe('pricing', () => {
  it('knows Gulf Standard Time weekdays', () => {
    assert.equal(weekdayInDubai('2026-12-07'), 1);
    assert.equal(weekdayInDubai('2026-12-11'), 5);
    assert.equal(weekdayInDubai('2026-12-12'), 6);
    assert.equal(weekdayInDubai('2026-02-31'), null);
  });

  it('uses the seasonal adult price inside the valid window', () => {
    const quote = quotePrice(request({ pax: { adult: 1, child: 0, infant: 0 } }));
    assert.equal(quote.ok, true);
    assert.equal(quote.lines[0]?.unitMinor, 15000);
  });

  it('falls back to the base price outside the season', () => {
    const quote = quotePrice(
      request({ date: '2026-11-02', pax: { adult: 1, child: 0, infant: 0 } }),
    );
    assert.equal(quote.lines[0]?.unitMinor, 10000);
  });

  it('lets a higher-priority weekend rule win', () => {
    const quote = quotePrice(
      request({ date: '2026-12-12', pax: { adult: 1, child: 0, infant: 0 } }),
    );
    assert.equal(quote.lines[0]?.unitMinor, 18000);
  });

  it('prices children and free infants separately', () => {
    const quote = quotePrice(request({ date: '2026-11-02' }));
    assert.equal(quote.subtotalMinor, 10000 * 2 + 7000);
    assert.equal(quote.lines.find((line) => line.code === 'infant')?.totalMinor, 0);
  });

  it('rejects a booking with no adult, too few seats, or too many seats', () => {
    assert.ok(
      quotePrice(request({ pax: { adult: 0, child: 2, infant: 0 } })).errors.includes('NO_ADULT'),
    );
    assert.ok(
      quotePrice(request({ minPax: 4, pax: { adult: 1, child: 0, infant: 0 } })).errors.includes(
        'MIN_PAX',
      ),
    );
    assert.ok(
      quotePrice(request({ maxPax: 2, pax: { adult: 3, child: 0, infant: 0 } })).errors.includes(
        'MAX_PAX',
      ),
    );
  });

  it('rejects children on adult-only variants', () => {
    const quote = quotePrice(
      request({ allowChild: false, allowInfant: false, pax: { adult: 1, child: 1, infant: 1 } }),
    );
    assert.ok(quote.errors.includes('CHILD_NOT_ALLOWED'));
    assert.ok(quote.errors.includes('INFANT_NOT_ALLOWED'));
  });

  it('charges a private vehicle once', () => {
    const quote = quotePrice(
      request({
        kind: 'private',
        minPax: 2,
        rules: [{ paxType: 'vehicle', amountMinor: 89900, priority: 0 }],
      }),
    );
    assert.equal(quote.ok, true);
    assert.equal(quote.totalMinor, 89900);
    assert.equal(quote.lines.length, 1);
  });

  it('multiplies per-person add-ons by paying guests and rejects bad add-ons', () => {
    const priced = quotePrice(request({ date: '2026-11-02', addons: [{ id: 'photo', qty: 1 }] }));
    assert.equal(priced.lines.find((line) => line.code === 'addon:photo')?.totalMinor, 15000);
    const unknown = quotePrice(request({ addons: [{ id: 'missing', qty: 1 }] }));
    assert.ok(unknown.errors.includes('ADDON_UNKNOWN'));
    const tooMany = quotePrice(request({ addons: [{ id: 'photo', qty: 3 }] }));
    assert.ok(tooMany.errors.includes('ADDON_QTY'));
  });

  it('applies a percent promo after the subtotal and extracts VAT from the discounted total', () => {
    const quote = quotePrice(
      request({
        date: '2026-11-02',
        pax: { adult: 1, child: 0, infant: 0 },
        promo: { type: 'percent', value: 10, minSpendMinor: 5000 },
      }),
    );
    assert.equal(quote.subtotalMinor, 10000);
    assert.equal(quote.discountMinor, 1000);
    assert.equal(quote.totalMinor, 9000);
    assert.ok(quote.taxMinor > 0);
    assert.ok(quote.taxMinor < quote.totalMinor);
  });

  it('ignores a promo below the minimum spend', () => {
    const quote = quotePrice(
      request({
        date: '2026-11-02',
        pax: { adult: 1, child: 0, infant: 0 },
        promo: { type: 'fixed', value: 5000, minSpendMinor: 20000 },
      }),
    );
    assert.equal(quote.discountMinor, 0);
  });
});

describe('rule conditions the admin screens can set', () => {
  const solo = { adult: 1, child: 0, infant: 0 };
  const base = { paxType: 'adult' as const, amountMinor: 10_000, priority: 0 };
  const unit = (rules: QuoteRequest['rules'], overrides: Partial<QuoteRequest> = {}) =>
    quotePrice(request({ pax: solo, rules, ...overrides })).lines[0]?.unitMinor;
  const rule = (fields: object) => ({ paxType: 'adult' as const, priority: 5, ...fields });

  it('ignores a rule that is switched off', () => {
    assert.equal(unit([base, rule({ amountMinor: 1, isActive: false })]), 10_000);
    assert.equal(unit([base, rule({ amountMinor: 1, isActive: true })]), 1);
  });

  it('takes a percentage of the base price, to the nearest fils', () => {
    assert.equal(unit([base, rule({ percent: 15 })]), 11_500);
    assert.equal(unit([base, rule({ percent: -90 })]), 1_000);
    assert.equal(unit([{ ...base, amountMinor: 335 }, rule({ percent: -10 })]), 302);
  });

  it('gives no price from rules alone, without a base price', () => {
    const rules = [rule({ percent: 10 }), rule({ amountMinor: 700, priority: 1 })];
    assert.equal(quotePrice(request({ pax: solo, rules })).ok, false);
  });

  it('gives an early-booking price only when booked that far ahead', () => {
    const rules = [base, rule({ amountMinor: 8_000, leadDays: 7 })];
    const travel = { date: '2026-12-20' };

    assert.equal(unit(rules, { ...travel, bookedOn: '2026-12-13' }), 8_000);
    assert.equal(unit(rules, { ...travel, bookedOn: '2026-12-14' }), 10_000);
    assert.equal(unit(rules, travel), 10_000);
  });
});

describe('a rule left without a base price', () => {
  const perPerson = baseRules.slice(0, 3);
  const vehicleRule = { paxType: 'vehicle' as const, amountMinor: 120000, priority: 10 };

  it('does not price a private package by the vehicle', () => {
    const quote = quotePrice(request({ kind: 'private', rules: [...perPerson, vehicleRule] }));

    assert.equal(quote.ok, true);
    assert.equal(quote.subtotalMinor, 27000);
  });

  it('does not price a guest type', () => {
    const rules = [perPerson[0]!, { paxType: 'child' as const, amountMinor: 5000, priority: 10 }];

    const quote = quotePrice(request({ rules, pax: { adult: 1, child: 1, infant: 0 } }));

    assert.deepEqual(quote.errors, ['NO_PRICE']);
  });
});
