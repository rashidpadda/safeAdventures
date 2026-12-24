import assert from 'node:assert/strict';
import { test } from 'node:test';
import { promoListSchema, promoStatsSchema } from '@safeadventures/shared';
import { createMockPromosClient } from './mock.ts';

const client = () => createMockPromosClient({ delayMs: 0, scenario: () => 'normal' });
const code = {
  code: 'TEST10',
  discount: { type: 'percent' as const, percent: 10 },
  minSpendMinor: 0,
  usageLimit: 50,
  perGuestLimit: 1,
  isFirstBookingOnly: false,
  minPax: 1,
  productSlugs: [],
};

async function promos(api: ReturnType<typeof client>) {
  const list = await api.list();
  assert.ok(list.ok);
  return promoListSchema.parse(list.data);
}

test('the sample codes and their figures meet the contract', async () => {
  const api = client();
  assert.ok((await promos(api)).length >= 4);
  const stats = await api.stats(30);
  assert.ok(stats.ok);
  const { codes, totals } = promoStatsSchema.parse(stats.data);
  assert.ok(totals.bookingsWithCode <= totals.bookings);
  // One code per order, so no booking is counted twice.
  assert.equal(
    totals.bookingsWithCode,
    codes.reduce((sum, entry) => sum + entry.redemptions, 0),
  );
  assert.equal(
    totals.revenueMinor,
    codes.reduce((sum, entry) => sum + entry.revenueMinor, 0),
  );
});

test('a new code starts unused and on; a taken code is refused', async () => {
  const api = client();
  const added = await api.create(code);
  assert.ok(added.ok);
  assert.deepEqual([added.data.usedCount, added.data.isActive], [0, true]);
  assert.deepEqual(await api.create(code), { ok: false, error: 'refused', reason: 'code_taken' });
});

test('a usage limit is never set below the times used', async () => {
  const api = client();
  const used = (await promos(api)).find((promo) => promo.usedCount > 1);
  assert.ok(used);
  assert.deepEqual(await api.update(used.id, { usageLimit: used.usedCount - 1 }), {
    ok: false,
    error: 'refused',
    reason: 'limit_below_used',
  });
  assert.ok((await api.update(used.id, { usageLimit: used.usedCount })).ok);
});

test('only the fields sent change, and an emptied date is removed', async () => {
  const api = client();
  const dated = (await promos(api)).find((promo) => promo.validTo);
  assert.ok(dated);
  const saved = await api.update(dated.id, { isActive: false, validTo: null });
  assert.ok(saved.ok);
  assert.equal(saved.data.isActive, false);
  assert.equal(saved.data.validTo, undefined);
  assert.equal(saved.data.code, dated.code);
  assert.deepEqual(await api.update('f'.repeat(24), { isActive: true }), {
    ok: false,
    error: 'notFound',
  });
});

test('"any number of uses" survives a change to something else', async () => {
  const api = client();
  const open = (await promos(api)).find((promo) => promo.perGuestLimit === null);
  assert.ok(open);
  const saved = await api.update(open.id, { minPax: 2 });
  assert.ok(saved.ok);
  assert.equal(saved.data.perGuestLimit, null);
});
