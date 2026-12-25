import assert from 'node:assert/strict';
import type { PricePaxType } from '../pricing';
import { test } from 'node:test';
import { ages } from '../catalog-kit';
import {
  addonSchema,
  createAddonRequestSchema,
  createVariantRequestSchema,
  mergePrices,
  STANDARD_AGE_RULES,
  updateAddonRequestSchema,
  updateVariantRequestSchema,
  variantSchema,
} from './catalog-options';
import { sampleAddon, sampleVariant, versioned } from './catalog-samples.test';
import { assertContract } from './contract-checks.test';

const updateVariant = versioned(updateVariantRequestSchema);

const { id, slug, isActive, updatedAt, ...newVariant } = sampleVariant;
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
  assert.ok(updateVariant.safeParse({ isActive: false }).success);
  assert.ok(updateAddonRequestSchema.safeParse({ isActive: false }).success);
  assert.equal(updateVariant.safeParse({}).success, false);
  assert.equal(updateAddonRequestSchema.safeParse({}).success, false);
});

test('the age rules shown for a new package are the ones the seed uses', () => {
  assert.deepEqual(STANDARD_AGE_RULES, ages);
});

const price = (paxType: PricePaxType, amountMinor: number) => ({ paxType, amountMinor });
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
  const accepts = (...prices: object[]) => updateVariant.safeParse({ prices }).success;
  assert.equal(accepts(price('adult', 0)), false);
  assert.equal(accepts(price('vehicle', 0)), false);
  assert.equal(accepts(price('adult', 1), price('child', 0)), true);
});

test('a departure time is given once', () => {
  assert.equal(updateVariant.safeParse({ slots: ['08:00', '08:00'] }).success, false);
});

test('a price change lists only the guest types that change', () => {
  const accepts = (...prices: object[]) => updateVariant.safeParse({ prices }).success;
  assert.equal(accepts(price('child', 50)), true);
  assert.equal(accepts(price('adult', 0)), false);
});

test('changed prices merge by guest type, and a switched-off type is dropped', () => {
  const stored = [price('adult', 100), price('child', 50), price('infant', 0)];
  const on = { kind: 'shared' as const, allowChild: true, allowInfant: true };
  assert.deepEqual(mergePrices(stored, [price('child', 60)], on), [
    price('adult', 100),
    price('child', 60),
    price('infant', 0),
  ]);
  assert.deepEqual(mergePrices(stored, undefined, { ...on, allowChild: false }), [
    price('adult', 100),
    price('infant', 0),
  ]);
});

test('a package keeps only the prices its kind uses', () => {
  const guests = { allowChild: true, allowInfant: true };
  const all = [price('adult', 100), price('child', 50), price('infant', 0), price('vehicle', 500)];
  assert.deepEqual(mergePrices(all, undefined, { ...guests, kind: 'shared' }), all.slice(0, 3));
  for (const kind of ['private', 'vip'] as const) {
    assert.deepEqual(mergePrices(all, undefined, { ...guests, kind }), [price('vehicle', 500)]);
  }
  // Without a vehicle price a private package is priced per person.
  const perPerson = all.slice(0, 3);
  assert.deepEqual(mergePrices(perPerson, undefined, { ...guests, kind: 'private' }), perPerson);
});
