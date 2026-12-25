import type { CancellationPolicy } from '@safeadventures/shared';

/** Dubai has no daylight saving: always UTC+4. */
const DUBAI_OFFSET_HOURS = 4;

export interface CancelUntil {
  /** The moment free cancellation ends. */
  at: Date;
  /** The same moment as Dubai wall clock, "YYYY-MM-DD". */
  date: string;
  /** "HH:mm" in Dubai. */
  time: string;
}

/**
 * Last moment of free cancellation for a booked trip: pickup time minus the policy hours. Only a
 * `free_until_hours` policy with a positive window has one; anything else returns null so the UI
 * shows the policy label instead of inventing a deadline.
 */
export function cancelUntil(
  policy: CancellationPolicy | undefined | null,
  date: string,
  slot: string,
): CancelUntil | null {
  if (!policy || policy.kind !== 'free_until_hours') return null;
  const hours = policy.hours;
  if (typeof hours !== 'number' || !Number.isFinite(hours) || hours <= 0) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(slot)) return null;
  const start = new Date(`${date}T${slot}:00+0${DUBAI_OFFSET_HOURS}:00`);
  if (Number.isNaN(start.getTime())) return null;
  const at = new Date(start.getTime() - hours * 3_600_000);
  const local = new Date(at.getTime() + DUBAI_OFFSET_HOURS * 3_600_000).toISOString();
  return { at, date: local.slice(0, 10), time: local.slice(11, 16) };
}
