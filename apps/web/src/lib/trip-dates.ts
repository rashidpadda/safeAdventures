import { evaluateCancellation, type CancellationPolicy } from '@safeadventures/shared';

/** Dubai has no daylight saving: always UTC+4. */
const DUBAI_OFFSET_MS = 4 * 3_600_000;

/** Start of a trip: its date and pickup time read as Dubai wall clock. Null if either is malformed. */
export function tripStart(date: string, slot: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(slot)) return null;
  const start = new Date(`${date}T${slot}:00+04:00`);
  return Number.isNaN(start.getTime()) ? null : start;
}

/** Today's date in Dubai, "YYYY-MM-DD". */
export function dubaiToday(now: Date): string {
  return new Date(now.getTime() + DUBAI_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * Whole calendar days from today (Dubai) to the trip date: 0 on the day, negative once past.
 * Counted by date, not by hours, so a trip tomorrow at 06:00 is "1 day to go" at 23:00 too.
 */
export function daysToGo(date: string, now: Date): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const day = Date.parse(`${date}T00:00:00Z`);
  const today = Date.parse(`${dubaiToday(now)}T00:00:00Z`);
  if (Number.isNaN(day)) return null;
  return Math.round((day - today) / 86_400_000);
}

export interface TripItem {
  date: string;
  slot: string;
  lineTotalMinor?: number;
  cancellation?: CancellationPolicy;
}

export interface TripOrder {
  status: string;
  paymentMode?: string;
  items: TripItem[];
  totals: { totalMinor: number };
}

/** Statuses of an order that was booked (money taken, or pay on the day). */
const BOOKED = new Set(['paid', 'confirmed']);
/** Statuses that end a booking without a trip. */
const ENDED = new Set(['cancelled', 'refunded']);

/** The latest start among the order's trips; null when no trip has a usable date. */
function lastStart(order: TripOrder): Date | null {
  const starts = order.items
    .map((item) => tripStart(item.date, item.slot))
    .filter((d): d is Date => d !== null);
  if (starts.length === 0) return null;
  return new Date(Math.max(...starts.map((d) => d.getTime())));
}

/** The earliest start among the order's trips. */
export function firstStart(order: TripOrder): Date | null {
  const starts = order.items
    .map((item) => tripStart(item.date, item.slot))
    .filter((d): d is Date => d !== null);
  if (starts.length === 0) return null;
  return new Date(Math.min(...starts.map((d) => d.getTime())));
}

export type TripGroup = 'upcoming' | 'completed' | 'cancelled' | 'hidden';

/**
 * Where an order belongs on the account page. Orders still waiting for payment, or that failed,
 * are not trips and are hidden. A booked order is upcoming until its last trip has started.
 */
export function tripGroup(order: TripOrder, now: Date): TripGroup {
  if (ENDED.has(order.status)) return 'cancelled';
  if (!BOOKED.has(order.status)) return 'hidden';
  const end = lastStart(order);
  if (!end) return 'hidden';
  return end.getTime() > now.getTime() ? 'upcoming' : 'completed';
}

export interface RefundPreview {
  /** False when any trip is outside its cancellation window (the server refuses then). */
  allowed: boolean;
  /** What would be refunded, in minor units; 0 for pay-on-the-day bookings. */
  refundMinor: number;
  /** True when nothing was paid online, so there is nothing to refund. */
  unpaid: boolean;
  /** False when a trip lacks its policy and the outcome cannot be shown. */
  known: boolean;
}

/** The outcome of cancelling now, from the same shared rule the server applies. */
export function refundPreview(order: TripOrder, now: Date): RefundPreview {
  const unpaid = order.paymentMode === 'pay_on_arrival';
  let allowed = true;
  let known = true;
  let sum = 0;
  for (const item of order.items) {
    const start = tripStart(item.date, item.slot);
    if (!start || !item.cancellation || typeof item.lineTotalMinor !== 'number') {
      known = false;
      continue;
    }
    const decision = evaluateCancellation(item.cancellation, start, now, item.lineTotalMinor);
    if (!decision.allowed) allowed = false;
    sum += decision.refundMinor;
  }
  return {
    allowed: allowed && known,
    refundMinor: unpaid ? 0 : Math.min(order.totals.totalMinor, sum),
    unpaid,
    known,
  };
}
