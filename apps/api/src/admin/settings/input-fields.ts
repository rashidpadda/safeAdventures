/** Readers for the loosely shaped bodies of the content routes: each takes one value or refuses it. */
import { BadRequestException } from '@nestjs/common';

export type Localized = { en: string; ar: string };
export type Body = Record<string, unknown>;

export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function fail(message: string): never {
  throw new BadRequestException(message);
}

export function str(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

export function loc(value: unknown, field: string, max = 4000, required = false): Localized {
  if (!value || typeof value !== 'object') fail(`${field} must have en and ar text`);
  const item = value as Record<string, unknown>;
  const result = { en: str(item.en, max), ar: str(item.ar, max) };
  if (required && !result.en) fail(`${field} needs English text`);
  return result;
}

export function int(value: unknown, field: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max)
    fail(`${field} must be a whole number from ${min} to ${max}`);
  return value;
}

export function bool(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') fail(`${field} must be true or false`);
  return value;
}

export function imageKey(value: unknown): string {
  const key = str(value, 500);
  if (
    /^[a-z0-9-]+$/.test(key) ||
    /^\/v1\/assets\/[a-f0-9]{24}$/.test(key) ||
    /^https:\/\//.test(key)
  )
    return key;
  fail('image must be a library photo, an uploaded photo, or an https link');
}

export function optionalImage(value: unknown): string {
  return str(value, 500) ? imageKey(value) : '';
}

export function slugOrEmpty(value: unknown, field: string): string {
  const slug = str(value, 120);
  if (slug && !SLUG.test(slug)) fail(`${field} must be a product slug like classic-evening-safari`);
  return slug;
}

export const blankLoc = (value: unknown) => value ?? { en: '', ar: '' };
