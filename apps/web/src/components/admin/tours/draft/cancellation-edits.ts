/** Changing a tour's cancellation policy without keeping numbers its kind does not use. */
import type { Product } from '@safeadventures/shared';

type Policy = Product['cancellation'];

/**
 * A figure the policy on screen no longer has comes back from the saved one, so switching kinds and
 * back again loses nothing.
 */
export function withKind(policy: Policy, kind: Policy['kind'], saved: Policy = policy): Policy {
  const { summary } = policy;
  const hours = policy.hours ?? saved.hours;
  const percent = policy.percent ?? saved.percent;
  if (kind === 'non_refundable') return { kind, summary };
  const window = hours === undefined ? {} : { hours };
  if (kind === 'free_until_hours') return { kind, ...window, summary };
  return { kind, ...window, ...(percent === undefined ? {} : { percent }), summary };
}

/** An emptied box leaves the number out; anything typed is kept for the contract to judge. */
export function withNumber(policy: Policy, key: 'hours' | 'percent', typed: string): Policy {
  const next = { ...policy };
  if (typed === '') delete next[key];
  else next[key] = Number(typed);
  return next;
}
