/** The calendar's data client on sample departures. Nothing is sent anywhere. */
import { closeDaysRequestSchema, updateDayRequestSchema } from '@safeadventures/shared';
import { failed, refused, succeeded } from '../client-result.ts';
import { createMockServer, type MockOptions } from '../mock-server.ts';
import { createTourFixtures } from '../tours/fixtures.ts';
import type { CalendarClient } from './client.ts';
import { datesBetween, datesOfMonth, departuresOf } from './fixtures.ts';
import { createDayStore, keyOf } from './mock-days.ts';

/** A year is as far as one closing reaches. */
const LONGEST_CLOSING = 366;

export function createMockCalendarClient(options: MockOptions = {}): CalendarClient {
  const tours = createTourFixtures();
  const store = createDayStore();
  const server = createMockServer<{ id: string }>([], options);
  const tourOf = (id: string) => tours.find((tour) => tour.id === id);

  return {
    month: ({ productId, month }) =>
      server.answer(() => {
        const tour = tourOf(productId);
        if (!tour) return failed('notFound');
        return succeeded(datesOfMonth(month).map((date) => store.dayOf(tour, date)));
      }),
    updateDay: (date, input) =>
      server.answer(() => {
        const request = updateDayRequestSchema.safeParse(input);
        if (!request.success) return failed('refused');
        const { productId, isClosed, reason, note, slots = [] } = request.data;
        const tour = tourOf(productId);
        if (!tour) return failed('notFound');
        const now = store.dayOf(tour, date);
        const next = slots.map((change) => {
          const current = now.slots.find((slot) => keyOf(slot) === keyOf(change));
          return current && { ...current, ...change };
        });
        // Everything is checked before anything changes.
        if (next.some((slot) => !slot)) return failed('notFound');
        if (next.some((slot) => slot && store.isOverTaken(slot))) return refused('below_taken');
        const day = store.changeOf(tour, date);
        if (isClosed !== undefined) day.isClosed = isClosed;
        if (reason !== undefined) day.reason = reason ?? undefined;
        if (note !== undefined) day.note = note ?? undefined;
        for (const slot of next) {
          if (slot) day.seats.set(keyOf(slot), slot);
        }
        return succeeded(store.dayOf(tour, date));
      }),
    closeDays: (input) =>
      server.answer(() => {
        const request = closeDaysRequestSchema.safeParse(input);
        if (!request.success) return failed('refused');
        const { productId, from, to, reason, isPreview } = request.data;
        const chosen = productId ? tours.filter((tour) => tour.id === productId) : tours;
        const dates = datesBetween(from, to);
        if (chosen.length === 0) return failed('notFound');
        if (dates.length > LONGEST_CLOSING) return failed('refused');
        const bookings = dates.flatMap((date) =>
          chosen.flatMap((tour) => {
            if (!isPreview) Object.assign(store.changeOf(tour, date), { isClosed: true, reason });
            return departuresOf(tour, date).flatMap((departure) =>
              departure.bookings.map(({ orderId, reference, pax }) => ({
                orderId,
                reference,
                date,
                guests: pax.adult + pax.child,
              })),
            );
          }),
        );
        return succeeded({ closedDays: dates.length, bookings });
      }),
    manifest: (date) =>
      server.answer(() =>
        succeeded(
          tours.flatMap((tour) =>
            departuresOf(tour, date).flatMap((departure) => departure.bookings),
          ),
        ),
      ),
  };
}
