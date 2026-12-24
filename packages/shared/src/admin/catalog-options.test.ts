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

const price = (paxType: string, amountMinor: number) => ({ paxType, amountMinor });
const acceptsNew = (change: object) =>
  createVariantRequestSchema.safeParse({ ...newVariant, ...change }).success;

test('a per-person package prices every guest type it allows; free is a typed 0', () => {
  const shared = { kind: 'shared', allowChild: true, allowInfant: true };
  const all = [price('adult', 100), price('child', 0), price('infant', 0)];
  assert.equal(acceptsNew({ ...shared, prices: all }), true);
  assert.equal(acceptsNew({ ...shared, prices: all.slice(0, 2) }), false);
  assert.equal(acceptsNew({ ...shared, prices: [all[0], all[2]] }), false);
  assert.equal(acceptsNew({ ...shared, allowInfant: false, prices: all.slice(0, 2) }), true);
  assert.equal(acceptsNew({ ...shared, prices: [price('vehicle', 100)] }), false);
});

test('a package priced per vehicle needs only the vehicle price', () => {
  assert.equal(acceptsNew({ kind: 'private', prices: [price('vehicle', 100)] }), true);
  assert.equal(acceptsNew({ kind: 'vip', prices: [price('vehicle', 100)] }), true);
});

test('the adult or vehicle price is above zero', () => {
  const accepts = (...prices: object[]) => updateVariantRequestSchema.safeParse({ prices }).success;
  assert.equal(accepts(price('adult', 0)), false);
  assert.equal(accepts(price('vehicle', 0)), false);
  assert.equal(accepts(price('adult', 1), price('child', 0)), true);
});

test('a departure time is given once', () => {
  assert.equal(updateVariantRequestSchema.safeParse({ slots: ['08:00', '08:00'] }).success, false);
});

test('a change that names everything about guests is judged like a new package', () => {
  const change = { kind: 'shared', allowChild: true, allowInfant: false };
  const update = (prices: object[]) =>
    updateVariantRequestSchema.safeParse({ ...change, prices }).success;
  assert.equal(update([price('adult', 100)]), false);
  assert.equal(update([price('adult', 100), price('child', 50)]), true);
});
