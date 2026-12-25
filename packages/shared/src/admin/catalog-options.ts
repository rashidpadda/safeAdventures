/**
 * Packages (variants) and extras (add-ons) of a tour:
 * `POST/PATCH /v1/admin/catalog/products/:id/variants[/:variantId]` and `…/addons[/:addonId]`
 * (`catalog.write`; a change of price also needs `pricing.write`). Deactivating is
 * `PATCH { isActive: false }`: nothing is deleted, past orders still name it.
 *
 * Set by the server, never sent: `slug` (from the English name), `isActive` (true when created)
 * and the age rules (`STANDARD_AGE_RULES`; a package without children starts adults at
 * `ADULTS_ONLY_MINIMUM_AGE`).
 */
import { z } from 'zod';
import { amountMinorSchema, objectIdSchema, slotSchema, timestampSchema } from './common';
import { localizedText } from './catalog-values';
import { PRICE_PAX_TYPES } from './price-rules';

export const STANDARD_AGE_RULES = {
  adult: { min: 12, max: 99 },
  child: { min: 3, max: 11 },
  infant: { min: 0, max: 2 },
} as const;
export const ADULTS_ONLY_MINIMUM_AGE = 16;

export const VARIANT_KINDS = ['shared', 'private', 'vip'] as const;

/** Why changing a package can be refused: saved meanwhile, or capacity under what is taken. */
export const VARIANT_REFUSALS = [
  'version_conflict',
  'below_taken',
  /** A published tour keeps at least one package on sale with a price. */
  'no_priced_package',
] as const;
export type VariantRefusal = (typeof VARIANT_REFUSALS)[number];

/** One price per guest type; only a child or an infant may be free. */
const priceListSchema = z
  .array(z.object({ paxType: z.enum(PRICE_PAX_TYPES), amountMinor: amountMinorSchema }).strict())
  .min(1)
  .refine(
    (prices) =>
      prices.every(
        ({ paxType, amountMinor }) =>
          amountMinor > 0 || (paxType !== 'adult' && paxType !== 'vehicle'),
      ),
    'The adult or vehicle price is above 0',
  );

const variantFields = z
  .object({
    name: localizedText(120, { required: true }),
    kind: z.enum(VARIANT_KINDS),
    minPax: z.number().int().min(1).max(200),
    maxPax: z.number().int().min(1).max(200),
    allowChild: z.boolean(),
    allowInfant: z.boolean(),
    slots: z
      .array(slotSchema)
      .min(1)
      .max(48)
      .refine((slots) => new Set(slots).size === slots.length, 'A time is listed twice'),
    /** Bookings per time slot: seats for shared packages, vehicles otherwise. */
    capacity: z.number().int().min(1).max(1000),
    /** Booking closes this long before departure. */
    cutoffMinutes: z.number().int().min(0).max(10080),
    /** Base prices (priority 0). The website's "from" price is an adult or per-vehicle one. */
    prices: priceListSchema,
  })
  .strict();

const isOrdered = (limits: { minPax?: number; maxPax?: number }) =>
  !limits.minPax || !limits.maxPax || limits.minPax <= limits.maxPax;
const orderProblem = { message: 'The maximum is below the minimum', path: ['maxPax'] };
const isChange = (change: object) => Object.keys(change).some((key) => key !== 'updatedAt');

interface Guests {
  kind?: (typeof VARIANT_KINDS)[number];
  allowChild?: boolean;
  allowInfant?: boolean;
  prices?: readonly { paxType: string }[];
}

/**
 * True when every guest the package takes can be charged: per vehicle, the vehicle price is
 * enough; per person, each allowed guest type needs its own. Without it they cannot book.
 * True also while one of these is not given: whoever merges a change judges the result.
 */
export function hasEveryPrice({ kind, allowChild, allowInfant, prices }: Guests): boolean {
  if (kind === undefined || allowChild === undefined || allowInfant === undefined) return true;
  if (prices === undefined) return true;
  const has = (type: string) => prices.some(({ paxType }) => paxType === type);
  if (kind !== 'shared' && has('vehicle')) return true;
  return has('adult') && (!allowChild || has('child')) && (!allowInfant || has('infant'));
}
const priceProblem = { message: 'A guest type has no price', path: ['prices'] };

type Price = z.infer<typeof priceListSchema>[number];

/**
 * The stored prices after a change (or of a new package): listed types replaced, then only those
 * the package uses kept. A leftover price would feed the website's "from" price.
 */
export function mergePrices(
  stored: readonly Price[],
  changes: readonly Price[] | undefined,
  {
    kind,
    allowChild,
    allowInfant,
  }: { kind: (typeof VARIANT_KINDS)[number]; allowChild: boolean; allowInfant: boolean },
): Price[] {
  const byType = new Map(stored.map((price) => [price.paxType, price]));
  for (const price of changes ?? []) byType.set(price.paxType, price);
  if (!allowChild) byType.delete('child');
  if (!allowInfant) byType.delete('infant');
  if (kind === 'shared') byType.delete('vehicle');
  else if (byType.has('vehicle')) {
    for (const paxType of ['adult', 'child', 'infant'] as const) byType.delete(paxType);
  }
  return [...byType.values()];
}

export const createVariantRequestSchema = variantFields
  .refine(isOrdered, orderProblem)
  .refine(hasEveryPrice, priceProblem);
export type CreateVariantRequest = z.infer<typeof createVariantRequestSchema>;
/**
 * `prices` here is a merge by guest type (see `mergePrices`): only the listed types change. Whether
 * every guest has a price is judged on the merged package, while it is on sale.
 */
export const updateVariantRequestSchema = variantFields
  .partial()
  .extend({ isActive: z.boolean().optional(), updatedAt: timestampSchema })
  .refine(isChange, 'Nothing to change')
  .refine(isOrdered, orderProblem);
export type UpdateVariantRequest = z.infer<typeof updateVariantRequestSchema>;

/** Create and update answer with the package. */
export const variantSchema = variantFields.extend({
  id: objectIdSchema,
  slug: z.string(),
  isActive: z.boolean(),
  /** The version a change is made on. */
  updatedAt: timestampSchema,
});
export type Variant = z.infer<typeof variantSchema>;

const addonFields = z
  .object({
    name: localizedText(160, { required: true }),
    priceMinor: amountMinorSchema,
    /** Charged for each guest rather than once. */
    perPax: z.boolean(),
    maxQty: z.number().int().min(1).max(50),
  })
  .strict();
export const createAddonRequestSchema = addonFields;
export type CreateAddonRequest = z.infer<typeof createAddonRequestSchema>;
export const updateAddonRequestSchema = addonFields
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .refine(isChange, 'Nothing to change');
export type UpdateAddonRequest = z.infer<typeof updateAddonRequestSchema>;
/** Create and update answer with the extra. */
export const addonSchema = addonFields.extend({
  id: objectIdSchema,
  slug: z.string(),
  isActive: z.boolean(),
});
export type Addon = z.infer<typeof addonSchema>;
