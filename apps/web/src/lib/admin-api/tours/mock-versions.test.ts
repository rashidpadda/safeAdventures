import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMockToursClient } from './mock-options.ts';

async function firstTour() {
  const client = createMockToursClient();
  const list = await client.list();
  assert.ok(list.ok);
  const [tour] = list.data;
  assert.ok(tour);
  return { client, tour };
}

test('a changed tour, package and price rule each get a later version', async () => {
  const { client, tour } = await firstTour();
  const [variant] = tour.variants;
  assert.ok(variant);

  const saved = await client.update(tour.id, { featured: true, updatedAt: tour.updatedAt });
  const version = { updatedAt: variant.updatedAt };
  const changed = await client.updateVariant(tour.id, variant.id, { capacity: 12, ...version });
  const made = await client.createPriceRule(variant.id, {
    paxType: 'adult',
    amountMinor: 100,
    priority: 1,
    isActive: true,
  });
  assert.ok(saved.ok && changed.ok && made.ok);
  const change = { amountMinor: 200, updatedAt: made.data.updatedAt };
  const repriced = await client.updatePriceRule(variant.id, made.data.id, change);
  assert.ok(repriced.ok);

  assert.ok(saved.data.updatedAt > tour.updatedAt);
  assert.ok(changed.data.updatedAt > variant.updatedAt);
  assert.ok(repriced.data.updatedAt > made.data.updatedAt);
});

test('a change made on an older version is refused, and overwrites nothing', async () => {
  const { client, tour } = await firstTour();
  const [variant] = tour.variants;
  assert.ok(variant);
  const stale = '2020-01-01T00:00:00.000Z';
  const conflict = { ok: false, error: 'refused', reason: 'version_conflict' };

  assert.deepEqual(await client.update(tour.id, { featured: false, updatedAt: stale }), conflict);
  assert.deepEqual(
    await client.updateVariant(tour.id, variant.id, { capacity: 1, updatedAt: stale }),
    conflict,
  );

  const read = await client.get(tour.id);
  assert.ok(read.ok);
  assert.deepEqual(read.data, tour);
});
