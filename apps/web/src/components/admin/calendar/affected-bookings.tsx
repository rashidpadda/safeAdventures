import type { CloseDaysResponse } from '@safeadventures/shared';
import { dayAndMonth } from './date-words';
import { calendarStrings as words } from './strings';

/** Who is booked on the days about to be closed. */
export function AffectedBookings({ bookings }: { bookings: CloseDaysResponse['bookings'] }) {
  const guests = bookings.reduce((total, booking) => total + booking.guests, 0);
  return (
    <div className="space-y-3">
      <p role="status" className="text-sm font-semibold">
        {words.affected(guests)}
      </p>
      {bookings.length > 0 ? (
        <ul
          aria-label={words.bookings}
          tabIndex={0}
          className="max-h-60 space-y-1 overflow-y-auto rounded-xl border border-line p-3 text-sm"
        >
          {bookings.map((booking) => (
            <li key={`${booking.orderId}-${booking.date}`}>
              {words.bookingLine(booking.reference, dayAndMonth(booking.date), booking.guests)}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
