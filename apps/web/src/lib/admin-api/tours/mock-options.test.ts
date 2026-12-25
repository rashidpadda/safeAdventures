import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ClientResult } from '../client-result.ts';
import { asReadNow } from './as-read-now.ts';
import { createMockToursClient } from './mock-options.ts';

const make = () => asReadNow(createMockToursClient({ delayMs: 0, scenario: () => 'normal' }));
function dataOf<Data>(result: ClientResult<Data, string>): Data {
  assert.ok(result.ok, JSON.stringify(result));
  return result.data;
}
async function firstTour() {
  const client = make();
  const [tour] = dataOf(await client.list());
  assert.ok(tour);
  const [variant] = tour.variants;
  assert.ok(variant);
  const read = async () => dataOf(await client.get(tour.id));
  return { client, tour, variant, read };
}
const name = { en: 'Test Sunset Package', ar: '' };
/** A price for every guest the sample package allows. */
const pricesFrom = (adultMinor: number) => [
  { paxType: 'adult' as const, amountMinor: adultMinor },
  { paxType: 'child' as const, amountMinor: 100 },
  { paxType: 'infant' as const, amountMinor: 0 },
];

test('a new base price moves the "from" price, in exact fils', async () => {
  const { client, tour, variant, read } = await firstTour();
  await client.updateVariant(tour.id, variant.id, {
    prices: pricesFrom(10001),
  });
  assert.equal((await read()).fromPriceMinor, 10001);
});

test('a package gets its web name from the server and starts active', async () => {
  const { client, tour, variant, read } = await firstTour();
  const { kind, minPax, maxPax, allowChild, allowInfant, slots, capacity } = variant;
  const fields = { kind, minPax, maxPax, allowChild, allowInfant, slots, capacity };
  const created = dataOf(
    await client.createVariant(tour.id, {
      ...fields,
      name,
      cutoffMinutes: 0,
      prices: pricesFrom(5000),
    }),
  );
  assert.equal(created.slug, 'test-sunset-package');
  assert.equal(created.isActive, true);
  assert.equal((await read()).fromPriceMinor, 5000);
});

test('a maximum below the minimum is refused and nothing changes', async () => {
  const { client, tour, variant, read } = await firstTour();
  const result = await client.updateVariant(tour.id, variant.id, { minPax: 9 });
  assert.deepEqual(result, { ok: false, error: 'refused' });
  assert.equal((await read()).variants[0]?.minPax, 1);
});

test('an extra is added and switched off, never deleted', async () => {
  const { client, tour, read } = await firstTour();
  const addon = dataOf(
    await client.createAddon(tour.id, { name, priceMinor: 500, perPax: true, maxQty: 2 }),
  );
  await client.updateAddon(tour.id, addon.id, { isActive: false });
  const saved = (await read()).addons.find((entry) => entry.id === addon.id);
  assert.equal(saved?.isActive, false);
});

test('a price rule can swap a price for a percentage, but never hold both or neither', async () => {
  const { client, variant, read } = await firstTour();
  const rule = dataOf(
    await client.createPriceRule(variant.id, {
      paxType: 'adult',
      amountMinor: 9900,
      validFrom: '2027-01-01',
      priority: 5,
      isActive: true,
    }),
  );
  const refusedResult = { ok: false, error: 'refused' };
  assert.deepEqual(
    await client.updatePriceRule(variant.id, rule.id, { percent: 10 }),
    refusedResult,
  );
  const swapped = dataOf(
    await client.updatePriceRule(variant.id, rule.id, {
      amountMinor: null,
      percent: 10,
      validFrom: null,
    }),
  );
  assert.equal(swapped.percent, 10);
  assert.equal('amountMinor' in swapped || 'validFrom' in swapped, false);
  dataOf(await client.deletePriceRule(variant.id, rule.id));
  assert.deepEqual((await read()).variants[0]?.priceRules, []);
});

test('two packages or extras with the same name get different web names', async () => {
  const { client, tour, variant } = await firstTour();
  const { kind, minPax, maxPax, allowChild, allowInfant, slots, capacity } = variant;
  const fields = { kind, minPax, maxPax, allowChild, allowInfant, slots, capacity };
  const prices = pricesFrom(5000);
  const twin = { ...fields, name, cutoffMinutes: 0, prices };
  const first = dataOf(await client.createVariant(tour.id, twin));
  const second = dataOf(await client.createVariant(tour.id, twin));
  assert.deepEqual([first.slug, second.slug], ['test-sunset-package', 'test-sunset-package-2']);
  const extra = { name, priceMinor: 500, perPax: true, maxQty: 2 };
  const one = dataOf(await client.createAddon(tour.id, extra));
  const two = dataOf(await client.createAddon(tour.id, extra));
  assert.notEqual(one.slug, two.slug);
});

test('a price change merges by guest type, and switching a type off drops its price', async () => {
  const { client, tour, variant, read } = await firstTour();
  await client.updateVariant(tour.id, variant.id, {
    prices: [{ paxType: 'child', amountMinor: 100 }],
  });
  const amounts = async () =>
    Object.fromEntries(
      (await read()).variants[0]?.prices.map((entry) => [entry.paxType, entry.amountMinor]) ?? [],
    );
  assert.deepEqual(await amounts(), { adult: 12900, child: 100, infant: 0 });
  await client.updateVariant(tour.id, variant.id, { allowChild: false });
  assert.deepEqual(await amounts(), { adult: 12900, infant: 0 });
});

test('a package on sale needs every price; one can always be taken off sale', async () => {
  const { client, tour, variant } = await firstTour();
  const change = (request: object) => client.updateVariant(tour.id, variant.id, request);
  const refusedResult = { ok: false, error: 'refused' };
  dataOf(await change({ allowChild: false }));
  assert.deepEqual(await change({ allowChild: true }), refusedResult);
  dataOf(await change({ isActive: false }));
  dataOf(await change({ allowChild: true }));
  assert.deepEqual(await change({ isActive: true }), refusedResult);
  dataOf(await change({ isActive: true, prices: [{ paxType: 'child', amountMinor: 0 }] }));
});

test('a new package keeps only the prices its kind uses', async () => {
  const { client, tour, variant } = await firstTour();
  const { minPax, maxPax, allowChild, allowInfant, slots, capacity } = variant;
  const created = dataOf(
    await client.createVariant(tour.id, {
      ...{ name, kind: 'private', minPax, maxPax, allowChild, allowInfant, slots, capacity },
      cutoffMinutes: 0,
      prices: [...pricesFrom(100), { paxType: 'vehicle', amountMinor: 900 }],
    }),
  );
  assert.deepEqual(created.prices, [{ paxType: 'vehicle', amountMinor: 900 }]);
});
