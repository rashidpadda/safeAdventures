import assert from 'node:assert/strict';
import { test } from 'node:test';
import { variantSchema } from './catalog-options';
import { productSchema } from './catalog-product';
import { sampleProduct, sampleRule, sampleVariant } from './catalog-samples.test';
import { priceRuleSchema } from './price-rules';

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
