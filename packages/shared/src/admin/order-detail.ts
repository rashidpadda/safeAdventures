/** `GET /v1/admin/orders/:id` (permission `bookings.read`). Titles and names are English. */
import { z } from 'zod';
import {
  amountMinorSchema,
  baseCurrencySchema,
  countSchema,
  isoDateSchema,
  objectIdSchema,
  paxSchema,
  slotSchema,
  timestampSchema,
} from './common';
import {
  ORDER_SOURCES,
  ORDER_STATUSES,
  PAYMENT_MODES,
  PAYMENT_PROVIDERS,
  PAYMENT_STATUSES,
} from './orders';

const orderItemSchema = z
  .object({
    id: z.string().min(1),
    productId: objectIdSchema,
    title: z.string(),
    variant: z.string(),
    date: isoDateSchema,
    slot: slotSchema,
    pax: paxSchema,
    /** Orders store which extras were bought and how many, not their price at the time. */
    addons: z.array(z.object({ name: z.string(), quantity: countSchema }).strict()),
    lineTotalMinor: amountMinorSchema,
    /**
     * The quote's lines as they were charged. Stored from task P4 on, so older orders have none.
     * `label` is written with the line (the quote itself only gives a code such as "adult").
     */
    priceLines: z
      .array(
        z
          .object({
            label: z.string(),
            quantity: countSchema,
            unitMinor: amountMinorSchema,
            totalMinor: amountMinorSchema,
          })
          .strict(),
      )
      .optional(),
    cancellationKind: z.enum(['free_until_hours', 'partial', 'non_refundable']),
    /** Null when the policy has no free period. */
    freeCancellationUntil: timestampSchema.nullable(),
  })
  .strict();

export const orderDetailSchema = z
  .object({
    id: objectIdSchema,
    reference: z.string().min(1),
    bookedAt: timestampSchema,
    /** The booking's version: a pickup change sends it back. */
    updatedAt: timestampSchema,
    status: z.enum(ORDER_STATUSES),
    source: z.enum(ORDER_SOURCES),
    paymentMode: z.enum(PAYMENT_MODES),
    paymentState: z.enum(PAYMENT_STATUSES).nullable(),
    currency: baseCurrencySchema,
    promoCode: z.string().optional(),
    pickup: z.string(),
    requests: z.string(),
    contact: z.object({ name: z.string(), email: z.string(), phone: z.string() }).strict(),
    travellers: z.array(
      z.object({ firstName: z.string(), lastName: z.string(), isLead: z.boolean() }).strict(),
    ),
    items: z.array(orderItemSchema),
    totals: z
      .object({
        subtotalMinor: amountMinorSchema,
        discountMinor: amountMinorSchema,
        /** VAT included in the total. */
        taxMinor: amountMinorSchema,
        totalMinor: amountMinorSchema,
      })
      .strict(),
    /** Money already returned; what can still be refunded is the amount paid minus this. */
    refundedMinor: amountMinorSchema,
    pendingRefundMinor: amountMinorSchema,
    cancelReason: z.string().nullable(),
    payments: z.array(
      z
        .object({
          id: objectIdSchema,
          provider: z.enum(PAYMENT_PROVIDERS),
          status: z.enum(PAYMENT_STATUSES),
          amountMinor: amountMinorSchema,
          createdAt: timestampSchema,
        })
        .strict(),
    ),
    vouchers: z.array(z.object({ code: z.string(), itemId: z.string() }).strict()),
    /** `author` is a staff email, a user id, or "guest", as stored. */
    notes: z.array(
      z.object({ createdAt: timestampSchema, text: z.string(), author: z.string() }).strict(),
    ),
    /** Audit entries of this order, newest first. */
    history: z.array(
      z.object({ createdAt: timestampSchema, actorName: z.string(), action: z.string() }).strict(),
    ),
    customer: z
      .object({
        bookings: countSchema,
        spendMinor: amountMinorSchema,
        firstBookedAt: timestampSchema,
      })
      .strict(),
  })
  .strict();
export type OrderDetail = z.infer<typeof orderDetailSchema>;
