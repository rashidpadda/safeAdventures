/**
 * Changes to one order, under `/v1/admin/orders/:id`. All need `bookings.write`; a cancellation
 * that returns money also needs `refunds.issue`.
 */
import { z } from 'zod';
import { amountMinorSchema, timestampSchema } from './common';
import { ORDER_STATUSES } from './orders';

/**
 * `POST …/cancel`. The refund is always stated (0 keeps the money), so a client bug can never
 * refund everything by omission. The API still caps it at what was paid.
 */
export const cancelOrderRequestSchema = z
  .object({
    reason: z.string().trim().min(1).max(500),
    refundMinor: amountMinorSchema,
  })
  .strict();
export type CancelOrderRequest = z.infer<typeof cancelOrderRequestSchema>;

/** Why the API may refuse a cancellation; screens word each one. */
export const CANCEL_REFUSALS = [
  'refund_too_high',
  'cancel_in_progress',
  /** The booking changed under the person cancelling it: the screen reads it again. */
  'order_closed',
  'provider_failed',
  /** An earlier refund has just been confirmed: nothing new was sent. */
  'refund_reconciled',
] as const;
export type CancelRefusal = (typeof CANCEL_REFUSALS)[number];

export const cancelOrderResponseSchema = z
  .object({ status: z.enum(ORDER_STATUSES), refundMinor: amountMinorSchema })
  .strict();
export type CancelOrderResponse = z.infer<typeof cancelOrderResponseSchema>;

/** Why the API may refuse a pickup change: someone else changed the booking in the meantime. */
export const PICKUP_REFUSALS = ['version_conflict'] as const;
export type PickupRefusal = (typeof PICKUP_REFUSALS)[number];

/**
 * `PATCH …/pickup`. Answers with what is now stored. The limits are the checkout's. `updatedAt` is
 * the booking's as it was read; the answer carries the new one.
 */
export const pickupRequestSchema = z
  .object({
    pickup: z.string().trim().max(200),
    requests: z.string().trim().max(500),
    updatedAt: timestampSchema,
  })
  .strict();
export type PickupRequest = z.infer<typeof pickupRequestSchema>;
export const pickupResponseSchema = pickupRequestSchema;
export type PickupResponse = z.infer<typeof pickupResponseSchema>;

/** `POST …/voucher/resend`. */
export const resendVoucherRequestSchema = z.object({}).strict();
export const resendVoucherResponseSchema = z.object({ sent: z.boolean() }).strict();
export type ResendVoucherResponse = z.infer<typeof resendVoucherResponseSchema>;

/** `POST …/notes` (exists today). */
export const orderNoteRequestSchema = z
  .object({ text: z.string().trim().min(1).max(500) })
  .strict();
export type OrderNoteRequest = z.infer<typeof orderNoteRequestSchema>;
export const orderNoteResponseSchema = z.object({ ok: z.boolean() }).strict();
export type OrderNoteResponse = z.infer<typeof orderNoteResponseSchema>;
