/**
 * The calendar's days, from the packages and what is stored. A day without a stored departure
 * shows the package's own figures, as the horizon fill would create it. Pure.
 */
import type { AvailabilityDay } from '@safeadventures/shared';
import type { CalendarPackage, HeldDeparture, StoredDeparture } from './calendar.repository';

type Slot = AvailabilityDay['slots'][number];

export interface MonthParts {
  packages: CalendarPackage[];
  departures: StoredDeparture[];
  held: HeldDeparture[];
}

const keyOf = (row: { variantId: string; date: string; slot: string }) =>
  `${row.variantId}|${row.date}|${row.slot}`;

/** `YYYY-MM-DD` for each day of `YYYY-MM`. */
export function datesOfMonth(month: string): string[] {
  const [year, number] = month.split('-').map(Number) as [number, number];
  const count = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return Array.from({ length: count }, (_, day) => `${month}-${String(day + 1).padStart(2, '0')}`);
}

export function monthDays(dates: string[], parts: MonthParts): AvailabilityDay[] {
  const stored = new Map(parts.departures.map((row) => [keyOf(row), row]));
  const held = new Map(parts.held.map((row) => [keyOf(row), row.qty]));
  return dates.map((date) => dayOf(date, parts, stored, held));
}

function dayOf(
  date: string,
  { packages, departures }: MonthParts,
  stored: Map<string, StoredDeparture>,
  held: Map<string, number>,
): AvailabilityDay {
  const slots: Slot[] = [];
  /** The departures on sale that day: what "closed" is judged on. */
  const onSale: (StoredDeparture | undefined)[] = [];
  for (const entry of packages) {
    const variantId = String(entry._id);
    const current = entry.isActive === false ? [] : entry.slots;
    const others = departures
      .filter((row) => row.variantId === variantId && row.date === date)
      .map((row) => row.slot);
    for (const slot of [...new Set([...current, ...others])].sort()) {
      const key = keyOf({ variantId, date, slot });
      const row = stored.get(key);
      const figures = {
        variantId,
        slot,
        unit: entry.kind === 'shared' ? ('seats' as const) : ('vehicles' as const),
        capacity: row?.capacity ?? entry.capacity,
        booked: row?.booked ?? 0,
        held: held.get(key) ?? 0,
        partnerHold: row?.partnerHold ?? 0,
      };
      const isCurrent = current.includes(slot);
      // A time or package no longer on sale is listed only while something is taken on it.
      if (!isCurrent && figures.booked + figures.held + figures.partnerHold === 0) continue;
      slots.push(figures);
      if (isCurrent) onSale.push(row);
    }
  }
  return { date, ...closureOf(onSale), slots };
}

function closureOf(onSale: (StoredDeparture | undefined)[]) {
  const reason = onSale.find((row) => row?.reason)?.reason;
  const note = onSale.find((row) => row?.note)?.note;
  return {
    isClosed: onSale.length > 0 && onSale.every((row) => row?.blocked === true),
    ...(reason && { reason }),
    ...(note && { note }),
  };
}
