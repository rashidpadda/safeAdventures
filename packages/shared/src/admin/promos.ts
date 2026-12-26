/** `/v1/admin/promos`. Everything here needs `pricing.write`. One code per order (OQ10). */
import { z } from 'zod';
import {
  amountMinorSchema,
  clearable,
  countSchema,
  isoDateSchema,
  objectIdSchema,
  timestampSchema,
  VERSION_REFUSALS,
} from './common';

export const promoDiscountSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('percent'), percent: z.number().int().min(1).max(100) }).strict(),
  z.object({ type: z.literal('fixed'), amountMinor: amountMinorSchema.positive() }).strict(),
]);

const codeSchema = z.string().regex(/^[A-Z0-9-]{2,40}$/, 'Use 2 to 40 capitals, digits or dashes');

/** Why the API refuses a new code or a change; the screen explains each. */
export const PROMO_REFUSALS = ['code_taken', 'limit_below_used', ...VERSION_REFUSALS] as const;
export type PromoRefusal = (typeof PROMO_REFUSALS)[number];

const rules = z
  .object({
    discount: promoDiscountSchema,
    minSpendMinor: amountMinorSchema,
    usageLimit: countSchema.positive(),
    /** Null means a guest may use the code any number of times. */
    perGuestLimit: countSchema.positive().nullable(),
    isFirstBookingOnly: z.boolean(),
    minPax: countSchema.positive(),
    /** Empty means every tour. */
    productSlugs: z.array(z.string().min(1)),
    validFrom: isoDateSchema.optional(),
    validTo: isoDateSchema.optional(),
  })
  .strict();

const isForwardRange = (promo: { validFrom?: string | null; validTo?: string | null }) =>
  !promo.validFrom || !promo.validTo || promo.validFrom <= promo.validTo;
const rangeProblem = { message: '"validFrom" is after "validTo"', path: ['validTo'] };

/** `POST`; answers with the promo. */
export const createPromoRequestSchema = rules
  .extend({ code: codeSchema })
  .refine(isForwardRange, rangeProblem);
export type CreatePromoRequest = z.infer<typeof createPromoRequestSchema>;

/**
 * `PATCH /:id`: edit or pause (see `clearable`). The code itself never changes. `updatedAt` is the
 * one the promo was read with (ADR 7).
 */
export const updatePromoRequestSchema = rules
  .partial()
  .extend({
    validFrom: clearable(isoDateSchema),
    validTo: clearable(isoDateSchema),
    isActive: z.boolean().optional(),
    updatedAt: timestampSchema,
  })
  .refine((change) => Object.keys(change).length > 1, 'Nothing to change')
  .refine(isForwardRange, rangeProblem);
export type UpdatePromoRequest = z.infer<typeof updatePromoRequestSchema>;

export const promoSchema = rules.extend({
  id: objectIdSchema,
  code: codeSchema,
  usedCount: countSchema,
  isActive: z.boolean(),
  updatedAt: timestampSchema,
});
export type Promo = z.infer<typeof promoSchema>;
export const promoListSchema = z.array(promoSchema);

/** `GET /stats?days` */
export const promoStatsQuerySchema = z
  .object({ days: z.coerce.number().int().min(1).max(365) })
  .strict();
/** Each booking is counted once. Revenue is what was paid, after the discount. */
export const promoStatsSchema = z
  .object({
    codes: z.array(
      z
        .object({
          code: codeSchema,
          redemptions: countSchema,
          discountMinor: amountMinorSchema,
          revenueMinor: amountMinorSchema,
        })
        .strict(),
    ),
    totals: z
      .object({
        bookings: countSchema,
        bookingsWithCode: countSchema,
        discountMinor: amountMinorSchema,
        revenueMinor: amountMinorSchema,
      })
      .strict(),
  })
  .strict();
export type PromoStats = z.infer<typeof promoStatsSchema>;
