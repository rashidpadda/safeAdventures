/** Field rules shared by the catalogue contracts. Limits are the current API's. */
import { z } from 'zod';

/** English and Arabic text. `required` asks for the English. */
export function localizedText(max: number, { required = false } = {}) {
  const en = z.string().trim().max(max);
  return z.object({ en: required ? en.min(1) : en, ar: z.string().trim().max(max) }).strict();
}

export const textListSchema = z.array(localizedText(600)).max(40);
export const slugSchema = z
  .string()
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes');
/** A library photo, an uploaded photo, or an https link. */
export const imageKeySchema = z
  .string()
  .max(500)
  .regex(/^([a-z0-9-]+|\/v1\/assets\/[a-f0-9]{24}|https:\/\/\S+)$/, 'Not a photo');
