/** `GET /v1/admin/reports/tours` (permission `reports.read`). */
import { z } from 'zod';
import { amountMinorSchema, countSchema, isoDateSchema, objectIdSchema } from './common';

export const tourReportQuerySchema = z
  .object({ from: isoDateSchema, to: isoDateSchema })
  .strict()
  .refine((range) => range.from <= range.to, { message: '"from" is after "to"', path: ['to'] });
export type TourReportQuery = z.infer<typeof tourReportQuerySchema>;

/** Seats booked over capacity; null when no capacity is recorded for the range. */
const fillRateSchema = z.number().min(0).max(1).nullable();

export const tourRowSchema = z
  .object({
    productId: objectIdSchema,
    title: z.string(),
    bookings: countSchema,
    guests: countSchema,
    /** Money collected less refunds, AED, including money kept on cancelled bookings. */
    revenueMinor: amountMinorSchema,
    fillRate: fillRateSchema,
  })
  .strict();
export type TourRow = z.infer<typeof tourRowSchema>;

export const tourReportSchema = z
  .object({
    rows: z.array(tourRowSchema),
    /** `bookings` and `guests` count each booking once, so they can be less than the rows add up. */
    totals: z
      .object({
        bookings: countSchema,
        guests: countSchema,
        revenueMinor: amountMinorSchema,
        fillRate: fillRateSchema,
      })
      .strict(),
  })
  .strict();
export type TourReport = z.infer<typeof tourReportSchema>;
