/** What each trip's cancellation policy allows of a booking. Pure rules, no storage. */
import { ConflictException } from '@nestjs/common';
import { evaluateCancellation, type CancellationPolicy } from '@safeadventures/shared';
import type { SeatRequest } from './order-state.repository';

export interface CancellableItem extends SeatRequest {
  cancellation: CancellationPolicy;
  start: string;
  lineTotalMinor: number;
}

const allowanceOf = (item: CancellableItem, now: Date) =>
  evaluateCancellation(item.cancellation, new Date(item.start), now, item.lineTotalMinor);

/** Staff return all that is left; a guest, what the policy of each trip allows of it. */
export function refundDue(
  remainingMinor: number,
  items: CancellableItem[],
  isStaff: boolean,
): number {
  const now = new Date();
  const allowed = isStaff
    ? remainingMinor
    : items.reduce((sum, item) => sum + allowanceOf(item, now).refundMinor, 0);
  return Math.max(0, Math.min(remainingMinor, allowed));
}

export function assertWithinPolicy(items: CancellableItem[]): void {
  for (const item of items) {
    const { allowed, reason } = allowanceOf(item, new Date());
    if (!allowed) throw new ConflictException(reason);
  }
}
