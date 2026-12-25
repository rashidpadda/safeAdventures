/** Bookings answers as the API shapes them, built from the invented fixtures. */
import { orderListQuerySchema } from '@safeadventures/shared';
import { createOrderFixtures } from '../src/lib/admin-api/orders/fixtures';
import { queryOrders } from '../src/lib/admin-api/orders/mock-query';

const now = new Date();
const orders = createOrderFixtures(now);
const listOf = (rows: typeof orders) => queryOrders(rows, orderListQuerySchema.parse({}), now);

/** A confirmed, paid booking. */
export const paidBooking = orders[0];
export const oneBooking = listOf([paidBooking]);
export const noBookings = listOf([]);

/** A day with nothing on it, as the dashboard route answers. */
export const quietDay = {
  date: now.toISOString().slice(0, 10),
  currency: 'AED',
  revenueMinor: 0,
  revenueSameDayLastWeekMinor: 0,
  newBookings: 0,
  bySource: [{ source: 'web', bookings: 0 }],
  guestsToday: 0,
  departures: [],
  refundsMinor: 0,
  refundsCount: 0,
  attention: [],
};
export const quietReport = {
  rows: [],
  totals: { bookings: 0, guests: 0, revenueMinor: 0, fillRate: null },
};
