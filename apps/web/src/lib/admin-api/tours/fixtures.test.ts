import assert from 'node:assert/strict';
import { test } from 'node:test';
import { productListSchema } from '@safeadventures/shared';
import { createOrderFixtures } from '../orders/fixtures.ts';
import { createTourFixtures } from './fixtures.ts';

test('the sample tours are what the contract allows', () => {
  const result = productListSchema.safeParse(createTourFixtures());
  assert.deepEqual(result.error?.issues ?? [], []);
});

test('every tour a sample booking names is in the catalogue under that name', () => {
  const titles = new Map(createTourFixtures().map((tour) => [tour.id, tour.title.en]));
  for (const order of createOrderFixtures(new Date())) {
    for (const item of order.items) assert.equal(titles.get(item.productId), item.title);
  }
});

test('the "from" price is the lowest base price of the packages', () => {
  const [evening] = createTourFixtures();
  assert.equal(evening?.fromPriceMinor, 12900);
});
