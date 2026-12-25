import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createProductRequestSchema,
  productListSchema,
  updateProductRequestSchema,
} from './catalog-product';
import { sampleCreate, sampleProduct, versioned } from './catalog-samples.test';
import { assertContract } from './contract-checks.test';

const updateProduct = versioned(updateProductRequestSchema);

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
    assert.equal(updateProduct.safeParse({ meetingPoint }).success, false);
  }
  assert.ok(updateProduct.safeParse({ meetingPoint: sampleCreate.meetingPoint }).success);
});

test('an update changes something and never carries packages, extras or ratings', () => {
  assert.ok(updateProduct.safeParse({ status: 'published' }).success);
  for (const change of [{}, { variants: [] }, { addons: [] }, { ratingAvg: 5 }]) {
    assert.equal(updateProduct.safeParse(change).success, false);
  }
});

test('a cancellation policy carries exactly the figures its kind needs', () => {
  const summary = { en: 'Policy', ar: '' };
  const accepts = (cancellation: object) =>
    updateProduct.safeParse({ cancellation: { summary, ...cancellation } }).success;
  assert.equal(accepts({ kind: 'free_until_hours', hours: 24 }), true);
  assert.equal(accepts({ kind: 'free_until_hours', hours: 0 }), true);
  assert.equal(accepts({ kind: 'partial', hours: 24, percent: 50 }), true);
  assert.equal(accepts({ kind: 'non_refundable' }), true);
  assert.equal(accepts({ kind: 'free_until_hours' }), false);
  assert.equal(accepts({ kind: 'partial', hours: 24 }), false);
  assert.equal(accepts({ kind: 'partial', percent: 50 }), false);
  assert.equal(accepts({ kind: 'non_refundable', hours: 24 }), false);
  assert.equal(accepts({ kind: 'non_refundable', percent: 0 }), false);
  assert.equal(accepts({ kind: 'free_until_hours', hours: 24, percent: 50 }), false);
});

test('a photo is a library name, an upload or an https link, and no other word', () => {
  const accepts = (imageKey: string) => updateProduct.safeParse({ imageKey }).success;
  for (const key of ['camel', `/v1/assets/${'a'.repeat(24)}`, 'https://example.test/a.jpg']) {
    assert.equal(accepts(key), true, key);
  }
  for (const key of ['nonsense', 'http://example.test/a.jpg', 'https://', '/v1/assets/abc', '']) {
    assert.equal(accepts(key), false, key);
  }
});

test('Arabic is never saved without its English', () => {
  const orphan = { en: ' ', ar: 'عربي' };
  for (const change of [
    { highlights: [orphan] },
    { itinerary: [{ title: orphan, body: { en: 'b', ar: '' } }] },
    { faqs: [{ q: { en: 'q', ar: '' }, a: orphan }] },
    { seoTitle: orphan },
  ]) {
    assert.equal(updateProduct.safeParse(change).success, false);
  }
  assert.ok(updateProduct.safeParse({ highlights: [{ en: 'x', ar: '' }] }).success);
});
