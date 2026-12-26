/**
 * Payments and refunds. Reading needs `reports.read`, refunding needs `refunds.issue`.
 * There is no refund-request queue: staff refund directly (PHASE2_PLAN, OQ4).
 */
import { z } from 'zod';
import {
  amountMinorSchema,
  baseCurrencySchema,
  isoDateSchema,
  listQuerySchema,
  objectIdSchema,
  pageSchema,
  timestampSchema,
} from './common';
import { PAYMENT_PROVIDERS, PAYMENT_STATUSES } from './orders';

export const PAYMENT_TYPES = ['payment', 'refund'] as const;
export type PaymentType = (typeof PAYMENT_TYPES)[number];

const filters = {
  type: z.enum(PAYMENT_TYPES).optional(),
  status: z.enum(PAYMENT_STATUSES).optional(),
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
};
const isForwardRange = (query: { from?: string; to?: string }) =>
  !query.from || !query.to || query.from <= query.to;
const rangeProblem = { message: '"from" is after "to"', path: ['to'] };

/** `GET /v1/admin/payments` */
export const paymentListQuerySchema = listQuerySchema
  .extend(filters)
  .refine(isForwardRange, rangeProblem);
export type PaymentListQuery = z.infer<typeof paymentListQuerySchema>;

/** `GET /v1/admin/payments/export.csv` (with VAT columns) */
export const paymentExportQuerySchema = listQuerySchema
  .omit({ page: true, pageSize: true })
  .extend(filters)
  .refine(isForwardRange, rangeProblem);
export type PaymentExportQuery = z.infer<typeof paymentExportQuerySchema>;

export const paymentRowSchema = z
  .object({
    id: objectIdSchema,
    createdAt: timestampSchema,
    orderId: objectIdSchema,
    reference: z.string().min(1),
    guestName: z.string(),
    provider: z.enum(PAYMENT_PROVIDERS),
    type: z.enum(PAYMENT_TYPES),
    currency: baseCurrencySchema,
    amountMinor: amountMinorSchema,
    status: z.enum(PAYMENT_STATUSES),
    /** What can still be refunded on the booking; 0 on refund rows and money not yet taken. */
    refundableMinor: amountMinorSchema,
    /** Given back on the booking so far; 0 on refund rows. */
    refundedMinor: amountMinorSchema,
    /** Refunds of the booking the provider has not yet confirmed; 0 on refund rows. */
    pendingRefundMinor: amountMinorSchema,
  })
  .strict();
export type PaymentRow = z.infer<typeof paymentRowSchema>;

export const paymentListSchema = pageSchema(paymentRowSchema).extend({
  /** Over every row that matches the filters, not only this page. */
  totals: z
    .object({
      collectedMinor: amountMinorSchema,
      refundedMinor: amountMinorSchema,
      dueMinor: amountMinorSchema,
    })
    .strict(),
});
export type PaymentList = z.infer<typeof paymentListSchema>;

/**
 * Why the API refuses a refund. Either way this request sent nothing; `refund_reconciled` means an
 * earlier one has just been found to have gone.
 */
export const REFUND_REFUSALS = ['over_refundable', 'provider_failed', 'refund_reconciled'] as const;
export type RefundRefusal = (typeof REFUND_REFUSALS)[number];

/** `POST /v1/admin/orders/:id/refunds` */
export const refundRequestSchema = z
  .object({
    amountMinor: amountMinorSchema.positive(),
    reason: z.string().trim().min(1).max(500),
    /** Made once per refund dialog, so a repeated request cannot refund twice. */
    idempotencyKey: z.string().uuid(),
  })
  .strict();
export type RefundRequest = z.infer<typeof refundRequestSchema>;

export const refundResponseSchema = z
  .object({
    /** Everything refunded on the order so far. */
    refundedMinor: amountMinorSchema,
    paymentState: z.enum(PAYMENT_STATUSES),
  })
  .strict();
export type RefundResponse = z.infer<typeof refundResponseSchema>;
