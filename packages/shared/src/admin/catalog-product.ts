/**
 * Tours under `/v1/admin/catalog/products` (`catalog.write`).
 * `GET`, `GET /:id`, `POST`, `PATCH /:id` and `POST /:id/duplicate` answer with products;
 * `DELETE /:id` answers `{ ok }`. A new or copied product is always hidden.
 *
 * Set by the server on create: `status` (hidden), `order` (last), ratings (0), the lowest price
 * (from the packages) and the category and city ids (from their slugs).
 */
import { z } from 'zod';
import { PRODUCT_TYPES } from '../constants';
import { addonSchema, variantSchema } from './catalog-options';
import { imageKeySchema, localizedText, slugSchema, textListSchema } from './catalog-values';
import { amountMinorSchema, baseCurrencySchema, objectIdSchema, timestampSchema } from './common';
import { priceRuleSchema } from './price-rules';

/** Why creating or changing a tour can be refused. */
export const PRODUCT_REFUSALS = [
  'slug_taken',
  'version_conflict',
  /** A tour is published only with a package on sale that has a price. */
  'no_priced_package',
] as const;
export type ProductRefusal = (typeof PRODUCT_REFUSALS)[number];

export const PRODUCT_STATUSES = ['published', 'hidden'] as const;
/** Every badge found in stored products. */
export const PRODUCT_BADGES = ['bestseller', 'top_rated', 'free_cancellation', 'instant'] as const;

/**
 * A missing figure reads as 0 hours in the refund engine, which would mean a full refund right up
 * to the start, so each kind must bring its own.
 */
const cancellationSchema = z
  .object({
    kind: z.enum(['free_until_hours', 'partial', 'non_refundable']),
    hours: z.number().int().min(0).max(720).optional(),
    percent: z.number().int().min(0).max(100).optional(),
    summary: localizedText(300),
  })
  .strict()
  .superRefine(({ kind, hours, percent }, context) => {
    const report = (path: 'hours' | 'percent', message: string) =>
      context.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });
    if (kind === 'non_refundable') {
      if (hours !== undefined) report('hours', 'A non-refundable tour has no deadline');
      if (percent !== undefined) report('percent', 'A non-refundable tour refunds nothing');
      return;
    }
    if (hours === undefined) report('hours', 'Give the hours before the start');
    if (kind === 'partial' && percent === undefined) report('percent', 'Give the refund percent');
    if (kind === 'free_until_hours' && percent !== undefined)
      report('percent', 'A free cancellation refunds in full');
  });

/** Everything the database requires and has no default for. */
const required = z
  .object({
    slug: slugSchema,
    type: z.enum(PRODUCT_TYPES),
    categorySlug: slugSchema,
    citySlug: slugSchema,
    title: localizedText(200, { required: true }),
    summary: localizedText(600),
    description: localizedText(4000),
    meetingPoint: z
      .object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        text: localizedText(300, { required: true }),
      })
      .strict(),
    durationMinutes: z.number().int().min(15).max(1440),
    confirmationType: z.enum(['instant', 'on_request']),
    cancellation: cancellationSchema,
    seoTitle: localizedText(120),
    seoDescription: localizedText(300),
    imageKey: imageKeySchema,
  })
  .strict();

/** Fields that start empty. */
const optionalContent = z
  .object({
    order: z.number().int().min(0).max(9999),
    featured: z.boolean(),
    highlights: textListSchema,
    inclusions: textListSchema,
    exclusions: textListSchema,
    importantInfo: textListSchema,
    whatToBring: textListSchema,
    pickupZones: textListSchema,
    itinerary: z
      .array(z.object({ title: localizedText(200), body: localizedText(1500) }).strict())
      .max(30),
    /** `q` and `a` are the stored names, which the storefront reads. */
    faqs: z.array(z.object({ q: localizedText(200), a: localizedText(1500) }).strict()).max(30),
    badges: z.array(z.enum(PRODUCT_BADGES)),
    vehicle: z
      .object({
        model: localizedText(120, { required: true }),
        className: localizedText(80, { required: true }),
        seats: z.number().int().min(1).max(60),
        luggage: z.number().int().min(0).max(60),
      })
      .strict()
      .nullable(),
  })
  .strict();

export const createProductRequestSchema = required;
export type CreateProductRequest = z.infer<typeof createProductRequestSchema>;

/** Packages, extras and price rules have their own endpoints. */
export const updateProductRequestSchema = required
  .merge(optionalContent)
  .extend({ status: z.enum(PRODUCT_STATUSES) })
  .partial()
  .strict()
  .extend({ updatedAt: timestampSchema })
  .refine((change) => Object.keys(change).length > 1, 'Nothing to change');
export type UpdateProductRequest = z.infer<typeof updateProductRequestSchema>;

export const productSchema = required.merge(optionalContent).extend({
  id: objectIdSchema,
  /** The version a change is made on. */
  updatedAt: timestampSchema,
  status: z.enum(PRODUCT_STATUSES),
  currency: baseCurrencySchema,
  fromPriceMinor: amountMinorSchema,
  variants: z.array(variantSchema.extend({ priceRules: z.array(priceRuleSchema) })),
  addons: z.array(addonSchema),
});
export type Product = z.infer<typeof productSchema>;
export const productListSchema = z.array(productSchema);
export const deleteProductResponseSchema = z.object({ ok: z.boolean() }).strict();
