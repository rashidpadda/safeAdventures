/** Shapes every admin endpoint shares. Response objects are strict: extra fields are an error. */
import { z } from 'zod';
import { PERMISSIONS, STAFF_ROLES } from './permissions';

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

export const amountMinorSchema = z.number().int().nonnegative().safe();

export const PAGE_SIZE_DEFAULT = 25;
export const PAGE_SIZE_MAX = 100;

/** Query of every list endpoint. Modules extend it with their filters and narrow `sort`. */
export const listQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(PAGE_SIZE_MAX).default(PAGE_SIZE_DEFAULT),
  /** A field name; a leading "-" reverses the order. */
  sort: z
    .string()
    .regex(/^-?[a-zA-Z]+$/)
    .optional(),
});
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
    message: z.union([z.string(), z.array(z.string())]),
    error: z.string().optional(),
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
