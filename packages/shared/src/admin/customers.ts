/**
 * `GET /v1/admin/customers`, `…/:id` (`bookings.read`) and `…/export.csv` (`customers.export`).
 * A customer is everyone with the same email across orders and accounts.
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
  timestampSchema,
} from './common';
import { ORDER_SOURCES, ORDER_STATUSES } from './orders';

/** Opaque: an HMAC of the email with a server secret, so addresses never appear in URLs. */
export const customerIdSchema = z.string().regex(/^[a-f\d]{64}$/, 'Not a customer id');

export const CUSTOMER_SEGMENTS = ['all', 'upcoming', 'returning'] as const;
export type CustomerSegment = (typeof CUSTOMER_SEGMENTS)[number];

/** `nextTrip`: those with a trip ahead first, soonest first. `-spend`: the highest spend first. */
export const CUSTOMER_SORTS = ['nextTrip', '-spend'] as const;
export type CustomerSort = (typeof CUSTOMER_SORTS)[number];

const filters = {
  segment: z.enum(CUSTOMER_SEGMENTS).default('all'),
  sort: z.enum(CUSTOMER_SORTS).default('nextTrip'),
};
export const customerListQuerySchema = listQuerySchema.extend(filters);
export type CustomerListQuery = z.infer<typeof customerListQuerySchema>;
export const customerExportQuerySchema = listQuerySchema
  .omit({ page: true, pageSize: true })
  .extend(filters);
export type CustomerExportQuery = z.infer<typeof customerExportQuerySchema>;

export const customerSchema = z
  .object({
    id: customerIdSchema,
    name: z.string(),
    email: z.string(),
    phone: z.string(),
    bookings: countSchema,
    currency: baseCurrencySchema,
    spendMinor: amountMinorSchema,
    lastTrip: isoDateSchema.nullable(),
    nextTrip: isoDateSchema.nullable(),
    /** Null for an account that has never booked. */
    source: z.enum(ORDER_SOURCES).nullable(),
  })
  .strict();
export type Customer = z.infer<typeof customerSchema>;
/**
 * Figures over every customer, whatever the list is filtered to. New and returning count those who
 * have booked. The average is money collected per booking made in the last 90 days, net of refunds;
 * null when there is none.
 */
export const customerSummarySchema = z
  .object({
    customers: countSchema,
    newThisMonth: countSchema,
    returningPercent: z.number().int().min(0).max(100).nullable(),
    averageSpendMinor: amountMinorSchema.nullable(),
  })
  .strict();
export type CustomerSummary = z.infer<typeof customerSummarySchema>;
export const customerListSchema = pageSchema(customerSchema).extend({
  summary: customerSummarySchema,
});

export const customerDetailSchema = customerSchema.extend({
  orders: z.array(
    z
      .object({
        id: objectIdSchema,
        reference: z.string().min(1),
        bookedAt: timestampSchema,
        status: z.enum(ORDER_STATUSES),
        totalMinor: amountMinorSchema,
      })
      .strict(),
  ),
});
export type CustomerDetail = z.infer<typeof customerDetailSchema>;
