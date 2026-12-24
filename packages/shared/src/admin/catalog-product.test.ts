import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createProductRequestSchema,
  productListSchema,
  updateProductRequestSchema,
} from './catalog-product';
import { sampleCreate, sampleProduct } from './catalog-samples.test';
import { assertContract } from './contract-checks.test';

test('the product as the admin reads it is strict', () => {
  assertContract(
    productListSchema,
    [sampleProduct],
    [
      'variants.priceRules.amountMinor',
      'variants.priceRules.validFrom',
      'variants.priceRules.validTo',
      'variants.priceRules.daysOfWeek',
      'variants.priceRules.leadDays',
      'cancellation.hours',
      'cancellation.percent',
    ],
  );
});

test('a new product carries everything the database requires', () => {
  assertContract(createProductRequestSchema, sampleCreate, [
    'cancellation.hours',
    'cancellation.percent',
  ]);
});

test('the meeting point is on the map and can be corrected later', () => {
  for (const point of [
    { lat: 91, lng: 0 },
    { lat: 0, lng: 181 },
  ]) {
    const meetingPoint = { ...sampleCreate.meetingPoint, ...point };
    assert.equal(updateProductRequestSchema.safeParse({ meetingPoint }).success, false);
  }
  assert.ok(
    updateProductRequestSchema.safeParse({ meetingPoint: sampleCreate.meetingPoint }).success,
  );
});

test('an update changes something and never carries packages, extras or ratings', () => {
  assert.ok(updateProductRequestSchema.safeParse({ status: 'published' }).success);
  for (const change of [{}, { variants: [] }, { addons: [] }, { ratingAvg: 5 }]) {
    assert.equal(updateProductRequestSchema.safeParse(change).success, false);
  }
});
