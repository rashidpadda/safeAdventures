/** Field rules shared by the catalogue contracts. Limits are the current API's. */
import { z } from 'zod';
import { PHOTO_LIBRARY } from '../photo-library';

/** The issue screens look for, to say which language is missing. */
export const ENGLISH_NEEDED = 'Arabic needs its English';

/** English and Arabic text. `required` asks for the English; Arabic alone is never accepted. */
export function localizedText(max: number, { required = false } = {}) {
  const en = z.string().trim().max(max);
  return z
    .object({ en: required ? en.min(1) : en, ar: z.string().trim().max(max) })
    .strict()
    .refine((text) => !text.ar || text.en, { message: ENGLISH_NEEDED, path: ['en'] });
}

export const textListSchema = z.array(localizedText(600)).max(40);
export const slugSchema = z
  .string()
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes');
const LIBRARY = new Set<string>(PHOTO_LIBRARY);
const UPLOADED_OR_LINKED = /^(\/v1\/assets\/[a-f0-9]{24}|https:\/\/\S+)$/;

/** A library photo, an uploaded photo, or an https link. No other word. */
export const imageKeySchema = z
  .string()
  .max(500)
  .refine((key) => LIBRARY.has(key) || UPLOADED_OR_LINKED.test(key), 'Not a photo');
