/**
 * `GET /v1/admin/dashboard` (permission `bookings.read`). Names of tours and variants are English,
 * as the whole admin is. The money fields are sent only to staff with `reports.read`.
 */
import { z } from 'zod';
import {
  amountMinorSchema,
  baseCurrencySchema,
  countSchema,
  isoDateSchema,
  objectIdSchema,
  slotSchema,
} from './common';
import { ORDER_SOURCES } from './orders';

export const dashboardQuerySchema = z.object({ date: isoDateSchema }).strict();
export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;

const departureSchema = z
  .object({
    time: slotSchema,
    productId: objectIdSchema,
    title: z.string(),
    variant: z.string(),
    guests: countSchema,
    booked: countSchema,
    capacity: countSchema,
  })
  .strict();

const orderAttention = {
  orderId: objectIdSchema,
  reference: z.string().min(1),
  text: z.string(),
};
const attentionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('payment_failed'), ...orderAttention }).strict(),
  z.object({ type: z.literal('no_pickup'), ...orderAttention }).strict(),
  z.object({ type: z.literal('partner_application'), text: z.string() }).strict(),
]);

export const dashboardSchema = z
  .object({
    date: isoDateSchema,
    currency: baseCurrencySchema.optional(),
    /** Money actually collected: unpaid pay-on-arrival bookings are not revenue. */
    revenueMinor: amountMinorSchema.optional(),
    revenueSameDayLastWeekMinor: amountMinorSchema.optional(),
    newBookings: countSchema,
    bySource: z.array(z.object({ source: z.enum(ORDER_SOURCES), bookings: countSchema }).strict()),
    guestsToday: countSchema,
    departures: z.array(departureSchema),
    refundsMinor: amountMinorSchema.optional(),
    refundsCount: countSchema,
    attention: z.array(attentionSchema),
  })
  .strict();
export type Dashboard = z.infer<typeof dashboardSchema>;
