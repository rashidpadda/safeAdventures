/**
 * A field that was edited, carried over to a newer read of the tour: only what the person typed
 * stays, so editing one language never puts back an older value of the other. Pure.
 */
type Plain = Readonly<Record<string, unknown>>;

const isPlain = (value: unknown): value is Plain =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function isSame(left: unknown, right: unknown): boolean {
  if (Array.isArray(left) && Array.isArray(right)) {
    return left.length === right.length && left.every((entry, at) => isSame(entry, right[at]));
  }
  if (isPlain(left) && isPlain(right)) {
    const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
    return [...keys].every((key) => isSame(left[key], right[key]));
  }
  return Object.is(left, right);
}

/** The texts of a row, for telling whether it is now somewhere else in the list. */
const textsOf = (row: unknown): string[] =>
  typeof row === 'string'
    ? [row.trim()].filter(Boolean)
    : isPlain(row)
      ? Object.values(row).flatMap(textsOf)
      : [];

/** True when a row carries text that another row had, which means rows were moved. */
function isReordered(typed: readonly unknown[], from: readonly unknown[]): boolean {
  return typed.some((row, at) => {
    const own = new Set(textsOf(from[at]));
    const elsewhere = new Set(from.filter((_entry, index) => index !== at).flatMap(textsOf));
    return textsOf(row).some((text) => !own.has(text) && elsewhere.has(text));
  });
}

function merged(typed: unknown, from: unknown, latest: unknown): unknown {
  if (isSame(typed, from)) return latest;
  if (Array.isArray(typed) && Array.isArray(from) && Array.isArray(latest)) {
    // Rows have no ids: they are matched by place, only while all three still line up.
    const linesUp = typed.length === from.length && from.length === latest.length;
    if (!linesUp || isReordered(typed, from)) return typed;
    return typed.map((row, at) => merged(row, from[at], latest[at]));
  }
  if (isPlain(typed) && isPlain(from) && isPlain(latest)) {
    const keys = new Set([...Object.keys(typed), ...Object.keys(latest)]);
    return Object.fromEntries(
      [...keys]
        .map((key) => [key, merged(typed[key], from[key], latest[key])] as const)
        .filter(([, value]) => value !== undefined),
    );
  }
  return typed;
}

export const rebased = <Value>(typed: Value, from: Value, latest: Value): Value =>
  merged(typed, from, latest) as Value;
