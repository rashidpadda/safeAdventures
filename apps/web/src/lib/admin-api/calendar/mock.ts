/** The calendar's data client on sample departures. Nothing is sent anywhere. */
import {
  closeDaysRequestSchema,
  closePreviewQuerySchema,
  gulfDate,
  updateDayRequestSchema,
  type ClosePreviewQuery,
  type Product,
} from '@safeadventures/shared';
import { failed, refused, succeeded } from '../client-result.ts';
import { createMockServer, type MockOptions } from '../mock-server.ts';
import { createTourFixtures } from '../tours/fixtures.ts';
import type { CalendarClient } from './client.ts';
import { datesBetween, datesOfMonth, departuresOf } from './fixtures.ts';
import { createDayStore, keyOf } from './mock-days.ts';

/** A year is as far as one closing reaches. */
const LONGEST_CLOSING = 366;

type Range = { tours: Product[]; dates: string[] };
type Unusable = { error: 'notFound' | 'refused' };

/** Days before today in the Gulf are never changed. */
const isPast = (date: string) => date < gulfDate(new Date());

export function createMockCalendarClient(options: MockOptions = {}): CalendarClient {
  const tours = createTourFixtures();
  const store = createDayStore();
  const server = createMockServer<{ id: string }>([], options);
  const tourOf = (id: string) => tours.find((tour) => tour.id === id);

  /** The days and tours a closing covers, or why it cannot be. */
  function rangeOf({ productId, from, to }: ClosePreviewQuery): Range | Unusable {
    const chosen = productId ? tours.filter((tour) => tour.id === productId) : tours;
    const dates = datesBetween(from, to);
    if (chosen.length === 0) return { error: 'notFound' as const };
    if (dates.length > LONGEST_CLOSING) return { error: 'refused' as const };
    return { tours: chosen, dates };
  }

  const affectedBy = ({ tours: chosen, dates }: Range) => ({
    closedDays: dates.length,
    bookings: dates.flatMap((date) =>
      chosen.flatMap((tour) =>
        departuresOf(tour, date).flatMap((departure) =>
          departure.bookings.map(({ orderId, reference, pax }) => ({
            orderId,
            reference,
            date,
            guests: pax.adult + pax.child + pax.infant,
          })),
        ),
      ),
    ),
  });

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
        if (isPast(date)) return refused('past_date');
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
    previewClose: (query) =>
      server.answer(() => {
        const request = closePreviewQuerySchema.safeParse(query);
        if (!request.success) return failed('refused');
        if (isPast(request.data.from)) return refused('past_date');
        const range = rangeOf(request.data);
        return 'error' in range ? failed(range.error) : succeeded(affectedBy(range));
      }),
    closeDays: (input) =>
      server.answer(() => {
        const request = closeDaysRequestSchema.safeParse(input);
        if (!request.success) return failed('refused');
        const { reason, ...asked } = request.data;
        if (isPast(asked.from)) return refused('past_date');
        const range = rangeOf(asked);
        if ('error' in range) return failed(range.error);
        for (const date of range.dates) {
          for (const tour of range.tours) {
            Object.assign(store.changeOf(tour, date), { isClosed: true, reason });
          }
        }
        return succeeded(affectedBy(range));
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
