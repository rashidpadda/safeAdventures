/**
 * `/v1/admin/catalog/variants/:variantId/price-rules` (`pricing.write`). A rule overrides the base
 * price (priority 0) when all its conditions hold; the highest priority wins.
 */
import { z } from 'zod';
import { amountMinorSchema, clearable, isoDateSchema, objectIdSchema } from './common';

export const PRICE_PAX_TYPES = ['adult', 'child', 'infant', 'vehicle'] as const;

const percentSchema = z
  .number()
  .int()
  .min(-90)
  .max(100)
  .refine((value) => value !== 0, 'A change of 0% does nothing');
/** 0 is Sunday. */
const daysOfWeekSchema = z.array(z.number().int().min(0).max(6)).max(7);
/** Applies when booked at least this many days ahead. */
const leadDaysSchema = z.number().int().min(1).max(365);

const fields = z
  .object({
    paxType: z.enum(PRICE_PAX_TYPES),
    /** Exactly one of `amountMinor` (new price) and `percent` (change to the base price). */
    amountMinor: amountMinorSchema.optional(),
    percent: percentSchema.optional(),
    validFrom: isoDateSchema.optional(),
    validTo: isoDateSchema.optional(),
    daysOfWeek: daysOfWeekSchema.optional(),
    leadDays: leadDaysSchema.optional(),
    priority: z.number().int().min(1).max(100),
    isActive: z.boolean(),
  })
  .strict();

const isForwardRange = (rule: { validFrom?: string | null; validTo?: string | null }) =>
  !rule.validFrom || !rule.validTo || rule.validFrom <= rule.validTo;
const rangeProblem = { message: '"validFrom" is after "validTo"', path: ['validTo'] };

type PriceChange = { amountMinor?: number | null; percent?: number | null };
const isSet = (value: number | null | undefined) => value !== undefined && value !== null;
const hasBoth = (rule: PriceChange) => isSet(rule.amountMinor) && isSet(rule.percent);
/** Removing one way of pricing is only allowed when the other one replaces it. */
const keepsOne = (rule: PriceChange) =>
  (rule.amountMinor !== null || isSet(rule.percent)) &&
  (rule.percent !== null || isSet(rule.amountMinor));

/** `POST`; answers with the rule. */
export const createPriceRuleRequestSchema = fields
  .refine(
    (rule) => (rule.amountMinor === undefined) !== (rule.percent === undefined),
    'Give a price or a percentage',
  )
  .refine(isForwardRange, rangeProblem);
export type CreatePriceRuleRequest = z.infer<typeof createPriceRuleRequestSchema>;

/** `PATCH …/:ruleId` (see `clearable`). `DELETE …/:ruleId` answers `{ ok }`. */
export const updatePriceRuleRequestSchema = fields
  .partial()
  .extend({
    amountMinor: clearable(amountMinorSchema),
    percent: clearable(percentSchema),
    validFrom: clearable(isoDateSchema),
    validTo: clearable(isoDateSchema),
    daysOfWeek: clearable(daysOfWeekSchema),
    leadDays: clearable(leadDaysSchema),
  })
  .refine((rule) => Object.keys(rule).length > 0, 'Nothing to change')
  .refine((rule) => !hasBoth(rule), 'Give a price or a percentage, not both')
  .refine(keepsOne, 'A rule needs a price or a percentage')
  .refine(isForwardRange, rangeProblem);
export type UpdatePriceRuleRequest = z.infer<typeof updatePriceRuleRequestSchema>;

export const priceRuleSchema = fields.extend({ id: objectIdSchema, variantId: objectIdSchema });
export type PriceRuleRecord = z.infer<typeof priceRuleSchema>;
/** `GET` */
export const priceRuleListSchema = z.array(priceRuleSchema);
export const deletePriceRuleResponseSchema = z.object({ ok: z.boolean() }).strict();
