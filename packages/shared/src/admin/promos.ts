/** `/v1/admin/promos`. Everything here needs `pricing.write`. One code per order (OQ10). */
import { z } from 'zod';
import { amountMinorSchema, countSchema, isoDateSchema, objectIdSchema } from './common';

export const promoDiscountSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('percent'), percent: z.number().int().min(1).max(100) }).strict(),
  z.object({ type: z.literal('fixed'), amountMinor: amountMinorSchema.positive() }).strict(),
]);

const codeSchema = z.string().regex(/^[A-Z0-9-]{2,40}$/, 'Use 2 to 40 capitals, digits or dashes');

const rules = z
  .object({
    discount: promoDiscountSchema,
    minSpendMinor: amountMinorSchema,
    usageLimit: countSchema.positive(),
    perGuestLimit: countSchema.positive(),
    isFirstBookingOnly: z.boolean(),
    minPax: countSchema.positive(),
    /** Empty means every tour. */
    productSlugs: z.array(z.string().min(1)),
    validFrom: isoDateSchema.optional(),
    validTo: isoDateSchema.optional(),
  })
  .strict();

const isForwardRange = (promo: { validFrom?: string; validTo?: string }) =>
  !promo.validFrom || !promo.validTo || promo.validFrom <= promo.validTo;
const rangeProblem = { message: '"validFrom" is after "validTo"', path: ['validTo'] };

/** `POST`; answers with the promo. */
export const createPromoRequestSchema = rules
  .extend({ code: codeSchema })
  .refine(isForwardRange, rangeProblem);
export type CreatePromoRequest = z.infer<typeof createPromoRequestSchema>;

/** `PATCH /:id`: edit or pause. The code itself never changes. */
export const updatePromoRequestSchema = rules
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .refine((change) => Object.keys(change).length > 0, 'Nothing to change')
  .refine(isForwardRange, rangeProblem);
export type UpdatePromoRequest = z.infer<typeof updatePromoRequestSchema>;

export const promoSchema = rules.extend({
  id: objectIdSchema,
  code: codeSchema,
  usedCount: countSchema,
  isActive: z.boolean(),
});
export type Promo = z.infer<typeof promoSchema>;
export const promoListSchema = z.array(promoSchema);

/** `GET /stats?days` */
export const promoStatsQuerySchema = z
  .object({ days: z.coerce.number().int().min(1).max(365) })
  .strict();
export const promoStatsSchema = z.array(
  z
    .object({ code: codeSchema, redemptions: countSchema, discountMinor: amountMinorSchema })
    .strict(),
);
export type PromoStats = z.infer<typeof promoStatsSchema>;
