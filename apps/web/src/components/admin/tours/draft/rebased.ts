/**
 * A field that was edited, carried over to a newer read of the tour: only what the person typed
 * stays, so editing one language never puts back an older value of the other. A list is taken
 * whole: its rows have no ids to match them by. Pure.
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

function merged(typed: unknown, from: unknown, latest: unknown): unknown {
  if (isSame(typed, from)) return latest;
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
