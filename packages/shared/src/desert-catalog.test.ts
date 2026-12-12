import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { SAFARI_SECTIONS, productFromPrice, seedProducts } from './catalog';

const desert = seedProducts.filter((product) => product.categorySlug === 'desert-safaris');
const images = join(__dirname, '../../../apps/web/public/images');

test('product slugs are unique', () => {
  const slugs = seedProducts.map((product) => product.slug);
  assert.equal(new Set(slugs).size, slugs.length);
});

test('every desert product has card details and a price', () => {
  for (const product of desert) {
    assert.ok(product.safari, `${product.slug} has no safari card details`);
    assert.ok(SAFARI_SECTIONS.includes(product.safari.section), product.slug);
    assert.ok(product.safari.tags.length >= 2, `${product.slug} needs at least 2 chips`);
    for (const tag of product.safari.tags) assert.ok(tag.en && tag.ar, product.slug);
    assert.ok(productFromPrice(product) > 0, `${product.slug} has no price`);
  }
});

test('every desert section has at least one product', () => {
  for (const section of SAFARI_SECTIONS) {
    assert.ok(
      desert.some((product) => product.safari?.section === section),
      `section ${section} is empty`,
    );
  }
});

test('every desert photo exists', () => {
  for (const product of desert) {
    assert.ok(existsSync(join(images, `${product.imageKey}.jpg`)), product.imageKey);
  }
});
