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
