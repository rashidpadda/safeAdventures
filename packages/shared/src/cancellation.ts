export interface CancellationPolicy {
  kind: 'free_until_hours' | 'partial' | 'non_refundable';
  hours?: number;
  percent?: number;
}

export interface CancellationDecision {
  allowed: boolean;
  refundMinor: number;
  reason: 'FREE' | 'PARTIAL' | 'WINDOW_CLOSED' | 'NON_REFUNDABLE' | 'ALREADY_STARTED';
}

export function evaluateCancellation(
  policy: CancellationPolicy,
  start: Date,
  now: Date,
  totalMinor: number,
): CancellationDecision {
  if (now.getTime() >= start.getTime()) {
    return { allowed: false, refundMinor: 0, reason: 'ALREADY_STARTED' };
  }
  if (policy.kind === 'non_refundable') {
    return { allowed: false, refundMinor: 0, reason: 'NON_REFUNDABLE' };
  }
  const hours = policy.hours ?? 0;
  const deadline = start.getTime() - hours * 60 * 60 * 1000;
  if (now.getTime() > deadline) {
    return { allowed: false, refundMinor: 0, reason: 'WINDOW_CLOSED' };
  }
  if (policy.kind === 'partial') {
    const percent = Math.min(100, Math.max(0, policy.percent ?? 0));
    return {
      allowed: true,
      refundMinor: Math.round((totalMinor * percent) / 100),
      reason: 'PARTIAL',
    };
  }
  return { allowed: true, refundMinor: totalMinor, reason: 'FREE' };
}

/** The last moment a booked trip can be cancelled for free, or null when there is none. */
export function freeCancellationUntil(policy: CancellationPolicy, start: Date): Date | null {
  const { kind, hours } = policy;
  if (kind !== 'free_until_hours' || !hours || hours <= 0) return null;
  const until = new Date(start.getTime() - hours * 60 * 60 * 1000);
  return Number.isNaN(until.getTime()) ? null : until;
}
