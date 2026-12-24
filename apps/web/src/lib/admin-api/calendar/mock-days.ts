/** The sample calendar held in memory: what was changed, laid over the made-up departures. */
import { seatsTaken, type AvailabilityDay, type Product } from '@safeadventures/shared';
import { departuresOf } from './fixtures.ts';

export interface DayChange {
  isClosed?: boolean;
  reason?: string;
  note?: string;
  /** Seats changed by departure, keyed by `keyOf`. */
  seats: Map<string, { capacity?: number; partnerHold?: number }>;
}

export const keyOf = (departure: { variantId: string; slot: string }) =>
  `${departure.variantId}|${departure.slot}`;

export function createDayStore() {
  const changes = new Map<string, DayChange>();

  const changeOf = (tour: Product, date: string): DayChange => {
    const key = `${tour.id}|${date}`;
    const found = changes.get(key) ?? { seats: new Map() };
    changes.set(key, found);
    return found;
  };

  function dayOf(tour: Product, date: string): AvailabilityDay {
    const { isClosed = false, reason, note, seats } = changeOf(tour, date);
    return {
      date,
      isClosed,
      ...(reason ? { reason } : {}),
      ...(note ? { note } : {}),
      slots: departuresOf(tour, date).map((departure) => {
        const { variantId, slot, unit, capacity, partnerHold, booked } = departure;
        const figures = { variantId, slot, unit, capacity, partnerHold, booked, held: 0 };
        return { ...figures, ...seats.get(keyOf(departure)) };
      }),
    };
  }

  /** True when the departure would hold fewer seats than are already taken. */
  const isOverTaken = (slot: AvailabilityDay['slots'][number]) => slot.capacity < seatsTaken(slot);

  return { changeOf, dayOf, isOverTaken };
}
