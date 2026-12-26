/** The contract describes stored data: every seeded row, as the API would send it, must parse. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seedProducts, seedPromos, type SeedProduct, type SeedVariant } from '../catalog';
import { hasEveryPrice } from './catalog-options';
import { productSchema } from './catalog-product';
import { promoSchema } from './promos';

const ID = '64b000000000000000000001';
const VERSION = '2027-01-01T10:00:00.000Z';

function variantRow(variant: SeedVariant) {
  const { priceRules, ageRules, ...stored } = variant;
  return {
    ...stored,
    id: ID,
    isActive: true,
    updatedAt: VERSION,
    prices: priceRules
      .filter((rule) => rule.priority === 0)
      .map(({ paxType, amountMinor }) => ({ paxType, amountMinor })),
    priceRules: priceRules
      .filter((rule) => rule.priority > 0)
      .map((rule) => ({
        id: ID,
        variantId: ID,
        paxType: rule.paxType,
        amountMinor: rule.amountMinor,
        priority: rule.priority,
        isActive: true,
        updatedAt: VERSION,
        // Stored names go through as they are.
        ...(rule.validFrom ? { validFrom: rule.validFrom } : {}),
        ...(rule.validTo ? { validTo: rule.validTo } : {}),
        ...(rule.daysOfWeek ? { daysOfWeek: rule.daysOfWeek } : {}),
      })),
  };
}

/** What the admin API sends for a seeded product: the fields of the contract, nothing else. */
function productRow(product: SeedProduct) {
  const { safetyStandards, languages, ratingAvg, ratingCount, featuredGroup, safari, ...stored } =
    product;
  const vehicle = product.vehicle
    ? {
        model: product.vehicle.model,
        className: product.vehicle.className,
        seats: product.vehicle.seats,
        luggage: product.vehicle.luggage,
      }
    : null;
  return {
    ...stored,
    id: ID,
    updatedAt: VERSION,
    status: 'published',
    featured: Boolean(featuredGroup),
    currency: 'AED',
    fromPriceMinor: 0,
    vehicle,
    variants: product.variants.map(variantRow),
    addons: product.addons.map((addon) => ({ ...addon, id: ID, isActive: true })),
  };
}

test('every seeded product, package, extra and price rule parses', () => {
  assert.ok(seedProducts.length > 20);
  const problems = seedProducts.flatMap((product) => {
    const parsed = productSchema.safeParse(productRow(product));
    if (parsed.success) return [];
    return parsed.error.issues.map(
      (issue) => `${product.slug}: ${issue.path.join('.')} ${issue.message}`,
    );
  });
  assert.deepEqual(problems, []);
});

test('every seeded package can charge every guest it allows', () => {
  const unpriced = seedProducts.flatMap((product) =>
    product.variants
      .filter((variant) => !hasEveryPrice(variantRow(variant)))
      .map((variant) => `${product.slug}/${variant.slug}`),
  );
  assert.deepEqual(unpriced, []);
});

test('every seeded promo code parses, with no per-guest limit', () => {
  for (const promo of seedPromos) {
    const discount =
      promo.type === 'percent'
        ? { type: 'percent', percent: promo.value }
        : { type: 'fixed', amountMinor: promo.value };
    const parsed = promoSchema.safeParse({
      id: ID,
      code: promo.code.toUpperCase(),
      discount,
      minSpendMinor: promo.minSpendMinor ?? 0,
      usageLimit: promo.usageLimit,
      usedCount: 0,
      perGuestLimit: null,
      isFirstBookingOnly: false,
      minPax: 1,
      productSlugs: [],
      validFrom: '2026-01-01',
      validTo: '2027-12-31',
      isActive: true,
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    assert.deepEqual(parsed.success ? [] : parsed.error.issues, [], promo.code);
  }
});
