/** The departures a tour has on sale on any day, with the figures a new one is stored with. Pure. */
import type { CalendarPackage } from './calendar.repository';

export interface Departure {
  variantId: string;
  slot: string;
  capacity: number;
  cutoffMinutes: number;
}

export const departureOf = (entry: CalendarPackage, slot: string): Departure => ({
  variantId: String(entry._id),
  slot,
  capacity: entry.capacity,
  cutoffMinutes: entry.cutoffMinutes,
});

export function onSaleDepartures(packages: CalendarPackage[]): Departure[] {
  return packages
    .filter((entry) => entry.isActive !== false)
    .flatMap((entry) => entry.slots.map((slot) => departureOf(entry, slot)));
}
