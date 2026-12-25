/** Shapes every admin endpoint shares. Response objects are strict: extra fields are an error. */
import { z } from 'zod';
import { PERMISSIONS, STAFF_ROLES } from './permissions';
import { BASE_CURRENCY } from '../constants';

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Not a record id');

/** A calendar day, YYYY-MM-DD, that exists. */
export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
  }, 'That day does not exist');

/** A moment in time, ISO 8601 with its offset. */
export const timestampSchema = z.string().datetime({ offset: true });

/** Why a change can be refused when someone else saved the record after it was read. */
export const VERSION_REFUSALS = ['version_conflict'] as const;
export type VersionRefusal = (typeof VERSION_REFUSALS)[number];

export const amountMinorSchema = z.number().int().nonnegative().safe();
/** Admin money is always the base currency: totals and charges are stored in AED. */
export const baseCurrencySchema = z.literal(BASE_CURRENCY);
export const countSchema = z.number().int().nonnegative();
/** A departure time, 24-hour HH:mm, Gulf time. */
export const slotSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use the format HH:mm');
export const paxSchema = z
  .object({ adult: countSchema, child: countSchema, infant: countSchema })
  .strict();

export const PAGE_SIZE_DEFAULT = 25;
export const PAGE_SIZE_MAX = 100;
export const PAGE_MAX = 1000;

/**
 * The rule of every change request (PATCH, and the day update): a field that is left out stays as
 * it is, `null` clears it, a value sets it. Use this for every stored field that may be empty;
 * fields the database requires stay plain optional, so `null` is refused for them.
 */
export function clearable<Field extends z.ZodTypeAny>(field: Field) {
  return field.nullable().optional();
}

/** Query of every list endpoint. Modules extend it with their filters and narrow `sort`. */
export const listQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    /** Capped so no request can skip without bound (ADR 2). */
    page: z.coerce.number().int().positive().max(PAGE_MAX).default(1),
    pageSize: z.coerce.number().int().positive().max(PAGE_SIZE_MAX).default(PAGE_SIZE_DEFAULT),
    /** A field name; a leading "-" reverses the order. */
    sort: z
      .string()
      .regex(/^-?[a-zA-Z]+$/)
      .optional(),
  })
  .strict();
export type ListQuery = z.infer<typeof listQuerySchema>;

export function pageSchema<Item extends z.ZodTypeAny>(itemSchema: Item) {
  return z
    .object({
      items: z.array(itemSchema),
      total: z.number().int().nonnegative(),
      page: z.number().int().positive(),
      pageSize: z.number().int().positive().max(PAGE_SIZE_MAX),
    })
    .strict();
}
export type Page<Item> = z.infer<ReturnType<typeof pageSchema<z.ZodType<Item>>>>;

/** The error body the API sends. */
export const apiErrorSchema = z
  .object({
    statusCode: z.number().int(),
    /** What a screen decides on, e.g. `VERSION_CONFLICT`. `message` is for people. */
    code: z.string().min(1),
    message: z.union([z.string(), z.array(z.string())]),
    error: z.string().optional(),
    /** Which inputs were refused, when the request failed its schema. */
    fields: z.array(z.object({ path: z.string(), message: z.string() }).strict()).optional(),
  })
  .strict();
export type ApiError = z.infer<typeof apiErrorSchema>;

/** `GET /v1/admin/me`: who is signed in and what they may do. */
export const meSchema = z
  .object({
    id: objectIdSchema,
    name: z.string(),
    email: z.string().email(),
    staffRole: z.enum(STAFF_ROLES),
    permissions: z.array(z.enum(PERMISSIONS)),
  })
  .strict();
export type Me = z.infer<typeof meSchema>;
