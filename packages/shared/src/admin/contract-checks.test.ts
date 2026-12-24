/** Shared checks for the contract tests. Named `.test.ts` so it never ships in the build. */
import assert from 'node:assert/strict';
import type { z } from 'zod';

type Path = (string | number)[];

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Every object inside the sample, with the path that leads to it. */
function objectPaths(value: unknown, path: Path = []): Path[] {
  if (Array.isArray(value))
    return value.flatMap((item, index) => objectPaths(item, [...path, index]));
  if (!isObject(value)) return [];
  const children = Object.entries(value).flatMap(([key, child]) =>
    objectPaths(child, [...path, key]),
  );
  return [path, ...children];
}

function changed(sample: unknown, path: Path, change: (target: Record<string, unknown>) => void) {
  const copy: unknown = structuredClone(sample);
  let target = copy;
  for (const step of path) target = (target as Record<string | number, unknown>)[step];
  assert.ok(isObject(target));
  change(target);
  return copy;
}

/**
 * The sample parses unchanged; then, for every object in it: an extra field is refused, each field
 * that is not listed in `optional` (dotted path without list indexes) is required, and each
 * `...Minor` amount refuses negative and fractional values.
 */
export function assertContract(schema: z.ZodTypeAny, sample: unknown, optional: string[] = []) {
  assert.deepEqual(schema.parse(sample), sample);
  const refuses = (value: unknown, what: string) =>
    assert.equal(schema.safeParse(value).success, false, what);

  for (const path of objectPaths(sample)) {
    const name = (key: string) =>
      [...path.filter((step) => typeof step === 'string'), key].join('.');
    refuses(
      changed(sample, path, (target) => (target.unexpected = 1)),
      `extra in ${path}`,
    );
    let keys: string[] = [];
    changed(sample, path, (target) => (keys = Object.keys(target)));
    for (const key of keys) {
      if (!optional.includes(name(key))) {
        refuses(
          changed(sample, path, (target) => delete target[key]),
          `without ${name(key)}`,
        );
      }
      if (!key.endsWith('Minor')) continue;
      for (const amount of [-1, 1.5]) {
        refuses(
          changed(sample, path, (target) => (target[key] = amount)),
          `${name(key)}=${amount}`,
        );
      }
    }
  }
}
