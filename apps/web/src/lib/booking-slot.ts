/** Pure rules for the booking card's time slot and add-to-cart errors (unit tested). */

/**
 * The slot to use now. Keeps the selection while it is still offered; otherwise picks the only
 * slot when exactly one is offered; otherwise nothing is selected ("").
 */
export function resolveSlot(offered: readonly string[], selected: string): string {
  if (selected && offered.includes(selected)) return selected;
  return offered.length === 1 ? (offered[0] ?? '') : '';
}

/** Submit needs a time. With none selected the visitor must pick one (or there is none to pick). */
export function slotProblem(offered: readonly string[], selected: string): 'none' | 'pick' | null {
  if (selected && offered.includes(selected)) return null;
  return offered.length === 0 ? 'none' : 'pick';
}

/** Reasons the availability check can give, and the quote errors the card has copy for. */
const AVAILABILITY_REASONS = ['BLOCKED', 'CUTOFF', 'SOLD_OUT', 'INSUFFICIENT'] as const;
const QUOTE_ERRORS = [
  'DATE_INVALID',
  'MIN_PAX',
  'MAX_PAX',
  'NO_ADULT',
  'NO_PRICE',
  'CHILD_NOT_ALLOWED',
  'INFANT_NOT_ALLOWED',
  'ADDON_UNKNOWN',
  'ADDON_QTY',
] as const;

export type BookingErrorKey =
  (typeof AVAILABILITY_REASONS)[number] | (typeof QUOTE_ERRORS)[number] | 'GENERIC';

const isKnown = (value: unknown): value is BookingErrorKey =>
  typeof value === 'string' &&
  ([...AVAILABILITY_REASONS, ...QUOTE_ERRORS] as string[]).includes(value);

/**
 * Message key for a failed add-to-cart response. "Sold out" appears only when the API's
 * availability reason really says so; a validation error shows its own message; anything else is
 * the generic one. The HTTP status itself never reaches the visitor.
 */
export function addToCartError(body: unknown): BookingErrorKey {
  const data = (body ?? {}) as {
    availability?: { reason?: unknown };
    errors?: unknown[];
  };
  if (isKnown(data.availability?.reason)) return data.availability!.reason as BookingErrorKey;
  const first = Array.isArray(data.errors) ? data.errors.find(isKnown) : undefined;
  return first ?? 'GENERIC';
}
