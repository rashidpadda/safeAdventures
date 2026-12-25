/**
 * A stored text as one of the values the contract allows. Anything else is a defect in the data,
 * which is better seen than passed on.
 */
export function storedValue<Value extends string>(
  allowed: readonly Value[],
  stored: string,
  what: string,
): Value {
  const known = allowed.find((value) => value === stored);
  if (known === undefined) throw new Error(`Unknown ${what} stored: ${stored}`);
  return known;
}
