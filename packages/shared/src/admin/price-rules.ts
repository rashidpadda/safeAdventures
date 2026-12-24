/**
 * `/v1/admin/catalog/variants/:variantId/price-rules` (`pricing.write`). A rule overrides the base
 * price (priority 0) when all its conditions hold; the highest priority wins.
 */
import { z } from 'zod';
import { amountMinorSchema, isoDateSchema, objectIdSchema } from './common';

export const PRICE_PAX_TYPES = ['adult', 'child', 'infant', 'vehicle'] as const;

const fields = z
  .object({
    paxType: z.enum(PRICE_PAX_TYPES),
    /** Exactly one of `amountMinor` (new price) and `percent` (change to the base price). */
    amountMinor: amountMinorSchema.optional(),
    percent: z
      .number()
      .int()
      .min(-90)
      .max(100)
      .refine((value) => value !== 0, 'A change of 0% does nothing')
      .optional(),
    dateFrom: isoDateSchema.optional(),
    dateTo: isoDateSchema.optional(),
    /** 0 is Sunday. */
    weekdays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
    /** Applies when booked at least this many days ahead. */
    leadDays: z.number().int().min(1).max(365).optional(),
    priority: z.number().int().min(1).max(100),
    isActive: z.boolean(),
  })
  .strict();

type Fields = Partial<z.infer<typeof fields>>;
const isForwardRange = (rule: Fields) =>
  !rule.dateFrom || !rule.dateTo || rule.dateFrom <= rule.dateTo;
const rangeProblem = { message: '"dateFrom" is after "dateTo"', path: ['dateTo'] };
const hasBoth = (rule: Fields) => rule.amountMinor !== undefined && rule.percent !== undefined;

/** `POST`; answers with the rule. */
export const createPriceRuleRequestSchema = fields
  .refine(
    (rule) => (rule.amountMinor === undefined) !== (rule.percent === undefined),
    'Give a price or a percentage',
  )
  .refine(isForwardRange, rangeProblem);
export type CreatePriceRuleRequest = z.infer<typeof createPriceRuleRequestSchema>;

/** `PATCH …/:ruleId`. `DELETE …/:ruleId` answers `{ ok }`. */
export const updatePriceRuleRequestSchema = fields
  .partial()
  .refine((rule) => Object.keys(rule).length > 0, 'Nothing to change')
  .refine((rule) => !hasBoth(rule), 'Give a price or a percentage, not both')
  .refine(isForwardRange, rangeProblem);
export type UpdatePriceRuleRequest = z.infer<typeof updatePriceRuleRequestSchema>;

export const priceRuleSchema = fields.extend({ id: objectIdSchema, variantId: objectIdSchema });
export type PriceRuleRecord = z.infer<typeof priceRuleSchema>;
/** `GET` */
export const priceRuleListSchema = z.array(priceRuleSchema);
export const deletePriceRuleResponseSchema = z.object({ ok: z.boolean() }).strict();
