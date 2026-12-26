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
/** For drivers and the office; guests never see it. */
const noteSchema = z.string().trim().min(1).max(500);

/** Why the API refuses a change of a day; the screen explains each. */
export const AVAILABILITY_REFUSALS = ['below_taken', 'past_date'] as const;
export type AvailabilityRefusal = (typeof AVAILABILITY_REFUSALS)[number];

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
    note: z.string().optional(),
    slots: z.array(
      z
        .object({
          variantId: objectIdSchema,
          slot: slotSchema,
          /** What the four figures count: seats on a shared package, cars otherwise. */
          unit: z.enum(['seats', 'vehicles']),
          capacity: countSchema,
          booked: countSchema,
          held: countSchema,
          /** Kept back for partners; not sold online. */
          partnerHold: countSchema,
        })
        .strict(),
    ),
  })
  .strict();
export type AvailabilityDay = z.infer<typeof availabilityDaySchema>;
export const availabilityMonthSchema = z.array(availabilityDaySchema);

/** Seats still for sale. Capacity may never go below what these three have taken. */
export const seatsTaken = (slot: { booked: number; held: number; partnerHold: number }) =>
  slot.booked + slot.held + slot.partnerHold;
export const seatsLeft = (slot: Parameters<typeof seatsTaken>[0] & { capacity: number }) =>
  Math.max(slot.capacity - seatsTaken(slot), 0);

/** A change to one departure; the others on the day are left as they are. */
const slotChangeSchema = z
  .object({
    variantId: objectIdSchema,
    slot: slotSchema,
    capacity: countSchema.optional(),
    partnerHold: countSchema.optional(),
  })
  .strict()
  .refine(
    (change) => change.capacity !== undefined || change.partnerHold !== undefined,
    'Nothing to change',
  );

/** `PUT …/:date` (see `clearable`); answers with the day. */
export const updateDayRequestSchema = z
  .object({
    productId: objectIdSchema,
    isClosed: z.boolean().optional(),
    reason: clearable(reasonSchema),
    note: clearable(noteSchema),
    slots: z.array(slotChangeSchema).min(1).optional(),
  })
  .strict()
  .refine(
    ({ isClosed, slots, reason, note }) =>
      [isClosed, slots, reason, note].some((value) => value !== undefined),
    'Nothing to change',
  );
export type UpdateDayRequest = z.infer<typeof updateDayRequestSchema>;

const rangeSchema = z
  .object({
    /** Without a product, every tour. */
    productId: objectIdSchema.optional(),
    from: isoDateSchema,
    to: isoDateSchema,
  })
  .strict();
const isForward = (range: { from: string; to: string }) => range.from <= range.to;
const rangeProblem = { message: '"from" is after "to"', path: ['to'] };

/**
 * `GET …/close-preview`: what closing these days would affect, in the shape of the close answer
 * (`closedDays` is how many days would close). It changes nothing.
 */
export const closePreviewQuerySchema = rangeSchema.refine(isForward, rangeProblem);
export type ClosePreviewQuery = z.infer<typeof closePreviewQuerySchema>;

/** `POST …/close`. Bookings are listed, not cancelled. */
export const closeDaysRequestSchema = rangeSchema
  .extend({ reason: reasonSchema })
  .refine(isForward, rangeProblem);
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
