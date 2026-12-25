import assert from 'node:assert/strict';
import { test } from 'node:test';
import { updateVariantRequestSchema, VARIANT_REFUSALS, variantSchema } from './catalog-options';
import { PRODUCT_REFUSALS, productSchema, updateProductRequestSchema } from './catalog-product';
import { sampleProduct, sampleRule, sampleVariant } from './catalog-samples.test';
import { VERSION_REFUSALS } from './common';
import { priceRuleSchema, updatePriceRuleRequestSchema } from './price-rules';

test('a tour, a package and a price rule each say when they were last changed', () => {
  for (const [name, schema, row] of [
    ['tour', productSchema, sampleProduct],
    ['package', variantSchema, sampleVariant],
    ['price rule', priceRuleSchema, sampleRule],
  ] as const) {
    assert.equal(schema.safeParse(row).success, true, name);
    const { updatedAt: _, ...unversioned } = row;
    assert.equal(schema.safeParse(unversioned).success, false, name);
  }
});

const at = '2027-01-01T10:00:00.000Z';

test('a change says which version it was made on, and a version alone changes nothing', () => {
  for (const [name, schema, change] of [
    ['tour', updateProductRequestSchema, { featured: true }],
    ['package', updateVariantRequestSchema, { capacity: 5 }],
    ['price rule', updatePriceRuleRequestSchema, { isActive: false }],
  ] as const) {
    assert.equal(schema.safeParse({ ...change, updatedAt: at }).success, true, name);
    assert.equal(schema.safeParse(change).success, false, `${name} without a version`);
    assert.equal(schema.safeParse({ updatedAt: at }).success, false, `${name} without a change`);
  }
});

test('a save on an older version is refused by name', () => {
  assert.ok(PRODUCT_REFUSALS.includes('version_conflict'));
  assert.deepEqual(VERSION_REFUSALS, ['version_conflict']);
});

test('a package change can also be refused for seats taken, or to keep a tour priced', () => {
  assert.deepEqual(VARIANT_REFUSALS, ['version_conflict', 'below_taken', 'no_priced_package']);
});
