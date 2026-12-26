export type AvailabilityReason = 'BLOCKED' | 'CUTOFF' | 'SOLD_OUT' | 'INSUFFICIENT';

export interface SlotState {
  capacity: number;
  booked: number;
  activeHolds: number;
  /** Kept back for partners; not sold online. Departures stored before it have none. */
  partnerHold?: number;
  blocked: boolean;
  cutoffMinutes: number;
  start: Date;
}

export interface Availability {
  remaining: number;
  bookable: boolean;
  reason?: AvailabilityReason;
}

/** Private and VIP bookings hold one vehicle. Shared bookings hold one seat per adult and child. */
export function inventoryUnits(
  kind: 'shared' | 'private' | 'vip',
  pax: { adult: number; child: number },
): number {
  if (kind === 'private' || kind === 'vip') return 1;
  return pax.adult + pax.child;
}

export function remainingSeats(slot: SlotState, now: Date, requested: number): Availability {
  if (slot.blocked) return { remaining: 0, bookable: false, reason: 'BLOCKED' };
  const cutoffAt = slot.start.getTime() - slot.cutoffMinutes * 60_000;
  if (now.getTime() > cutoffAt) return { remaining: 0, bookable: false, reason: 'CUTOFF' };
  const remaining = slot.capacity - slot.booked - slot.activeHolds - (slot.partnerHold ?? 0);
  if (remaining <= 0) return { remaining: 0, bookable: false, reason: 'SOLD_OUT' };
  if (requested > remaining) return { remaining, bookable: false, reason: 'INSUFFICIENT' };
  return { remaining, bookable: true };
}

/** Gulf Standard Time slot start. `time` is HH:mm. */
export function slotStart(date: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const parsed = new Date(`${date}T${time}:00+04:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}
