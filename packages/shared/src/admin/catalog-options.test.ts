import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ages } from '../catalog-kit';
import {
  addonSchema,
  createAddonRequestSchema,
  createVariantRequestSchema,
  STANDARD_AGE_RULES,
  updateAddonRequestSchema,
  updateVariantRequestSchema,
  variantSchema,
} from './catalog-options';
import { sampleAddon, sampleVariant } from './catalog-samples.test';
import { assertContract } from './contract-checks.test';

const { id, slug, isActive, ...newVariant } = sampleVariant;
const newAddon = { name: sampleAddon.name, priceMinor: 6000, perPax: true, maxQty: 4 };

test('packages and extras are strict', () => {
  assertContract(variantSchema, sampleVariant);
  assertContract(createVariantRequestSchema, newVariant);
  assertContract(addonSchema, sampleAddon);
  assertContract(createAddonRequestSchema, newAddon);
});

test('guest limits and times must make sense', () => {
  for (const change of [{ minPax: 7 }, { slots: [] }, { slots: ['25:00'] }, { prices: [] }]) {
    const request = { ...newVariant, ...change };
    assert.equal(createVariantRequestSchema.safeParse(request).success, false);
  }
});

test('deactivating is an update; an empty update is refused', () => {
  assert.ok(updateVariantRequestSchema.safeParse({ isActive: false }).success);
  assert.ok(updateAddonRequestSchema.safeParse({ isActive: false }).success);
  assert.equal(updateVariantRequestSchema.safeParse({}).success, false);
  assert.equal(updateAddonRequestSchema.safeParse({}).success, false);
});

test('the age rules shown for a new package are the ones the seed uses', () => {
  assert.deepEqual(STANDARD_AGE_RULES, ages);
});

test('a package keeps an adult or a per-vehicle price', () => {
  const accepts = (...types: string[]) =>
    updateVariantRequestSchema.safeParse({
      prices: types.map((paxType) => ({ paxType, amountMinor: 100 })),
    }).success;
  assert.equal(accepts('adult'), true);
  assert.equal(accepts('vehicle'), true);
  assert.equal(accepts('adult', 'child'), true);
  assert.equal(accepts('child'), false);
  assert.equal(accepts('child', 'infant'), false);
});
