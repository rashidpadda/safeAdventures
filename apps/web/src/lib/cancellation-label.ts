import type { CancellationPolicy } from '@safeadventures/shared';

/** Message key under `product.cancellationLabel` plus its ICU values; the caller translates it. */
export interface CancellationLabel {
  key: 'freeUntil' | 'freeUntilShort' | 'partial' | 'partialShort' | 'nonRefundable' | 'unknown';
  values: { hours?: number; percent?: number };
  /** True only for a free-cancellation policy with a window (green "Free cancellation" tag). */
  free: boolean;
}

const positive = (n: number | undefined): n is number =>
  typeof n === 'number' && Number.isFinite(n) && n > 0;

/**
 * What the facts row and booking card say about cancellation, taken from the product's policy so
 * 24 and 72 hours never get hard-coded. `short` is the phone wording ("Free until 24h before").
 * A policy without a usable window never claims "free": it falls back to `unknown`.
 */
export function cancellationLabel(
  policy: CancellationPolicy | undefined,
  short = false,
): CancellationLabel {
  if (!policy) return { key: 'unknown', values: {}, free: false };
  if (policy.kind === 'non_refundable') return { key: 'nonRefundable', values: {}, free: false };
  if (policy.kind === 'free_until_hours' && positive(policy.hours)) {
    return {
      key: short ? 'freeUntilShort' : 'freeUntil',
      values: { hours: policy.hours },
      free: true,
    };
  }
  if (policy.kind === 'partial' && positive(policy.hours) && positive(policy.percent)) {
    return {
      key: short ? 'partialShort' : 'partial',
      values: { hours: policy.hours, percent: Math.min(100, Math.round(policy.percent)) },
      free: false,
    };
  }
  return { key: 'unknown', values: {}, free: false };
}
