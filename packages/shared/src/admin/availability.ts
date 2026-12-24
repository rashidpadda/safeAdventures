/**
 * Calendar and availability, under `/v1/admin/availability`. Reading and changing need
 * `catalog.write`; the manifest needs `bookings.read`.
 */
import { z } from 'zod';
import {
  clearable,
  countSchema,
  isoDateSchema,
  objectIdSchema,
  paxSchema,
  slotSchema,
} from './common';

const reasonSchema = z.string().trim().min(1).max(200);

/** `GET …?productId&month` */
export const availabilityQuerySchema = z
  .object({
    productId: objectIdSchema,
    month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use the format YYYY-MM'),
  })
  .strict();
export type AvailabilityQuery = z.infer<typeof availabilityQuerySchema>;

export const availabilityDaySchema = z
  .object({
    date: isoDateSchema,
    isClosed: z.boolean(),
    reason: z.string().optional(),
    slots: z.array(
      z
        .object({
          variantId: objectIdSchema,
          slot: slotSchema,
          capacity: countSchema,
          booked: countSchema,
          held: countSchema,
        })
        .strict(),
    ),
  })
  .strict();
export type AvailabilityDay = z.infer<typeof availabilityDaySchema>;
export const availabilityMonthSchema = z.array(availabilityDaySchema);

/** `PUT …/:date` (see `clearable`); answers with the day. Capacity below booked plus held is refused by the API. */
export const updateDayRequestSchema = z
  .object({
    productId: objectIdSchema,
    isClosed: z.boolean().optional(),
    reason: clearable(reasonSchema),
    slots: z
      .array(
        z.object({ variantId: objectIdSchema, slot: slotSchema, capacity: countSchema }).strict(),
      )
      .min(1)
      .optional(),
  })
  .strict()
  .refine(
    (day) => day.isClosed !== undefined || day.slots !== undefined || day.reason !== undefined,
    'Nothing to change',
  );
export type UpdateDayRequest = z.infer<typeof updateDayRequestSchema>;

/** `POST …/close`. Without a product every tour is closed. Bookings are listed, not cancelled. */
export const closeDaysRequestSchema = z
  .object({
    productId: objectIdSchema.optional(),
    from: isoDateSchema,
    to: isoDateSchema,
    reason: reasonSchema,
  })
  .strict()
  .refine((range) => range.from <= range.to, { message: '"from" is after "to"', path: ['to'] });
export type CloseDaysRequest = z.infer<typeof closeDaysRequestSchema>;

export const closeDaysResponseSchema = z
  .object({
    closedDays: countSchema,
    bookings: z.array(
      z
        .object({
          orderId: objectIdSchema,
          reference: z.string().min(1),
          date: isoDateSchema,
          guests: countSchema,
        })
        .strict(),
    ),
  })
  .strict();
export type CloseDaysResponse = z.infer<typeof closeDaysResponseSchema>;

/** `GET …/:date/manifest` */
export const manifestSchema = z.array(
  z
    .object({
      orderId: objectIdSchema,
      reference: z.string().min(1),
      guestName: z.string(),
      phone: z.string(),
      title: z.string(),
      variant: z.string(),
      slot: slotSchema,
      pax: paxSchema,
      pickup: z.string(),
    })
    .strict(),
);
export type Manifest = z.infer<typeof manifestSchema>;
