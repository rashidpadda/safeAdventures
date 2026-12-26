/** Readers for the lists and keyed records of the home page. */
import { fail, int, type Body } from './input-fields';

export function listOf(value: unknown, field: string, max: number): Body[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) fail(`${field} must be a list`);
  if (value.length > max) fail(`${field} can have at most ${max} entries`);
  return value as Body[];
}

export function recordOf(value: unknown, field: string): [string, Body][] {
  const entries = Object.entries((value ?? {}) as Body);
  if (entries.length > 80) fail(`${field} has too many entries`);
  return entries.filter(([key]) => /^[A-Za-z0-9]{1,40}$/.test(key)) as [string, Body][];
}

export const thrillOf = (value: unknown, field: string) => int(value, field, 0, 5);
