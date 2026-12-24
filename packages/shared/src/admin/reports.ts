/** `GET /v1/admin/reports/tours` (permission `reports.read`). */
import { z } from 'zod';
import { amountMinorSchema, countSchema, isoDateSchema, objectIdSchema } from './common';

export const tourReportQuerySchema = z
  .object({ from: isoDateSchema, to: isoDateSchema })
  .strict()
  .refine((range) => range.from <= range.to, { message: '"from" is after "to"', path: ['to'] });
export type TourReportQuery = z.infer<typeof tourReportQuerySchema>;

export const tourReportSchema = z.array(
  z
    .object({
      productId: objectIdSchema,
      title: z.string(),
      bookings: countSchema,
      guests: countSchema,
      /** Collected money, AED. */
      revenueMinor: amountMinorSchema,
      /** Booked seats over capacity; null when no capacity is recorded for the range. */
      fillRate: z.number().min(0).max(1).nullable(),
    })
    .strict(),
);
export type TourReport = z.infer<typeof tourReportSchema>;
