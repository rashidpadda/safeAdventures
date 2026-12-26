/**
 * `POST /v1/admin/assets` takes one photo (`content.write` or `catalog.write` staff). The limits
 * are the API's; screens check them before sending.
 */
import { z } from 'zod';
import { objectIdSchema } from './common';

export const IMAGE_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const IMAGE_UPLOAD_MAX_BYTES = 3 * 1024 * 1024;

/** `upload_unavailable`: this data source cannot store files (sample data). */
export const UPLOAD_REFUSALS = ['upload_unavailable'] as const;
export type UploadRefusal = (typeof UPLOAD_REFUSALS)[number];

export function uploadProblemOf(file: { type: string; size: number }): 'type' | 'size' | null {
  if (!(IMAGE_UPLOAD_TYPES as readonly string[]).includes(file.type)) return 'type';
  return file.size > IMAGE_UPLOAD_MAX_BYTES ? 'size' : null;
}

/** The file as a data URL; the API reads what it really is from its bytes. */
export const uploadRequestSchema = z
  .object({
    /** Only a label, so a long one is cut rather than refused. */
    name: z
      .string()
      .trim()
      .transform((name) => name.slice(0, 120)),
    dataUrl: z.string().max(6_000_000),
  })
  .strict();
export type UploadRequest = z.infer<typeof uploadRequestSchema>;
export const uploadResponseSchema = z
  .object({ id: objectIdSchema, url: z.string().min(1) })
  .strict();
export type UploadResponse = z.infer<typeof uploadResponseSchema>;
