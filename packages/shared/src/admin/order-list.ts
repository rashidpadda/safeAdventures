/**
 * `GET /v1/admin/orders` and `GET /v1/admin/orders/export.csv` (permission `bookings.read`).
 * Titles and variant names are English. The export answers with CSV, so only its query is here.
 */
import { z } from 'zod';
import {
  amountMinorSchema,
  baseCurrencySchema,
  countSchema,
  isoDateSchema,
  listQuerySchema,
  objectIdSchema,
  pageSchema,
  paxSchema,
  slotSchema,
  timestampSchema,
} from './common';
import { ORDER_SOURCES, ORDER_STATUSES, PAYMENT_MODES, PAYMENT_STATUSES } from './orders';

export const ORDER_TABS = [
  'all',
  'upcoming',
  'pending',
  'needs_pickup',
  'completed',
  'cancelled',
] as const;
export type OrderTab = (typeof ORDER_TABS)[number];

export const ORDER_SORTS = [
  '-bookedAt',
  'bookedAt',
  '-tripDate',
  'tripDate',
  '-total',
  'total',
] as const;

const filters = {
  tab: z.enum(ORDER_TABS).default('all'),
  tripFrom: isoDateSchema.optional(),
  tripTo: isoDateSchema.optional(),
  productId: objectIdSchema.optional(),
  source: z.enum(ORDER_SOURCES).optional(),
  sort: z.enum(ORDER_SORTS).default('-bookedAt'),
};

const isForwardRange = (query: { tripFrom?: string; tripTo?: string }) =>
  !query.tripFrom || !query.tripTo || query.tripFrom <= query.tripTo;
const rangeProblem = { message: '"tripFrom" is after "tripTo"', path: ['tripTo'] };

export const orderListQuerySchema = listQuerySchema
  .extend(filters)
  .refine(isForwardRange, rangeProblem);
export type OrderListQuery = z.infer<typeof orderListQuerySchema>;

export const orderExportQuerySchema = listQuerySchema
  .omit({ page: true, pageSize: true })
  .extend(filters)
  .refine(isForwardRange, rangeProblem);
export type OrderExportQuery = z.infer<typeof orderExportQuerySchema>;

export const orderListItemSchema = z
  .object({
    id: objectIdSchema,
    reference: z.string().min(1),
    bookedAt: timestampSchema,
    guestName: z.string(),
    pax: paxSchema,
    items: z.array(
      z
        .object({ title: z.string(), variant: z.string(), date: isoDateSchema, slot: slotSchema })
        .strict(),
    ),
    pickup: z.string(),
    source: z.enum(ORDER_SOURCES),
    currency: baseCurrencySchema,
    totalMinor: amountMinorSchema,
    paymentMode: z.enum(PAYMENT_MODES),
    /** Status of the latest payment record; null when there is none. */
    paymentState: z.enum(PAYMENT_STATUSES).nullable(),
    status: z.enum(ORDER_STATUSES),
  })
  .strict();
export type OrderListItem = z.infer<typeof orderListItemSchema>;

export const orderListSchema = pageSchema(orderListItemSchema).extend({
  /** How many orders each tab would show with the other filters applied. */
  counts: z
    .object({
      all: countSchema,
      upcoming: countSchema,
      pending: countSchema,
      needs_pickup: countSchema,
      completed: countSchema,
      cancelled: countSchema,
    })
    .strict(),
});
export type OrderList = z.infer<typeof orderListSchema>;
