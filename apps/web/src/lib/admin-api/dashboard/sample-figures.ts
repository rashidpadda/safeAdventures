/** Turns the sample orders into the dashboard's answers, with the shared counting rules. */
import {
  attentionOf,
  dayFiguresOf,
  tourFiguresOf,
  type Dashboard,
  type OrderDetail,
  type Permission,
  type TourReport,
} from '@safeadventures/shared';

/** Every sample departure has this many seats. */
const SEATS = 40;
const ATTENTION_WORDS = {
  payment_failed: 'The card payment did not go through',
  no_pickup: 'No pickup hotel yet',
} as const;

export function sampleDashboard(
  orders: readonly OrderDetail[],
  date: string,
  permissions: readonly Permission[],
  now: Date,
): Dashboard {
  const facts = orders.map((order) => ({ ...order, pickup: order.pickup }));
  // The sample data records no refund times: they count as made today.
  const refunds = orders
    .filter((order) => order.refundedMinor > 0)
    .map((order) => ({ amountMinor: order.refundedMinor, createdAt: now.toISOString() }));
  const { departures, refundsMinor, revenueMinor, revenueSameDayLastWeekMinor, ...counts } =
    dayFiguresOf(facts, refunds, date);
  const money = permissions.includes('reports.read')
    ? { currency: 'AED' as const, revenueMinor, revenueSameDayLastWeekMinor, refundsMinor }
    : {};
  return {
    date,
    ...counts,
    ...money,
    bySource: [{ source: 'web', bookings: counts.newBookings }],
    departures: departures.map((row) => ({ ...row, booked: row.guests, capacity: SEATS })),
    attention: [
      ...attentionOf(facts, date).map((entry) => ({ ...entry, text: ATTENTION_WORDS[entry.type] })),
      { type: 'partner_application', text: 'Test Company 01 applied to be a partner' },
    ],
  };
}

export function sampleTourReport(
  orders: readonly OrderDetail[],
  range: { from: string; to: string },
): TourReport {
  const days = (Date.parse(range.to) - Date.parse(range.from)) / 86_400_000 + 1;
  return tourFiguresOf(orders, range, () => SEATS * days);
}
