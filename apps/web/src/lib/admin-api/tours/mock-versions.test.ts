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

  const saved = await client.update(tour.id, { featured: true });
  const changed = await client.updateVariant(tour.id, variant.id, { capacity: 12 });
  const made = await client.createPriceRule(variant.id, {
    paxType: 'adult',
    amountMinor: 100,
    priority: 1,
    isActive: true,
  });
  assert.ok(saved.ok && changed.ok && made.ok);
  const repriced = await client.updatePriceRule(variant.id, made.data.id, { amountMinor: 200 });
  assert.ok(repriced.ok);

  assert.ok(saved.data.updatedAt > tour.updatedAt);
  assert.ok(changed.data.updatedAt > variant.updatedAt);
  assert.ok(repriced.data.updatedAt > made.data.updatedAt);
});
