import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tourFiguresOf, type TourOrder } from './tour-figures';

const trip = (productId: string, date: string, adult: number, lineTotalMinor: number) => ({
  productId,
  title: `Tour ${productId}`,
  date,
  slot: '14:30',
  pax: { adult, child: 0, infant: 0 },
  lineTotalMinor,
});
const paid = { status: 'paid' as const, amountMinor: 30000 };
const orders: TourOrder[] = [
  {
    status: 'confirmed',
    items: [trip('a', '2027-01-05', 2, 20000), trip('b', '2027-01-06', 2, 10000)],
    payments: [paid],
    refundedMinor: 0,
  },
  {
    status: 'confirmed',
    items: [trip('a', '2027-01-05', 3, 30000)],
    payments: [{ status: 'due', amountMinor: 30000 }],
    refundedMinor: 0,
  },
  {
    status: 'cancelled',
    items: [trip('a', '2027-01-05', 9, 9)],
    payments: [paid],
    refundedMinor: 30000,
  },
  {
    status: 'confirmed',
    items: [trip('a', '2027-02-01', 9, 9)],
    payments: [paid],
    refundedMinor: 0,
  },
];
const range = { from: '2027-01-01', to: '2027-01-07' };

test('each tour counts its bookings, guests and the money collected for it', () => {
  const { rows } = tourFiguresOf(orders, range, () => 10);
  assert.deepEqual(rows, [
    { productId: 'a', title: 'Tour a', bookings: 2, guests: 5, revenueMinor: 20000, fillRate: 0.5 },
    { productId: 'b', title: 'Tour b', bookings: 1, guests: 2, revenueMinor: 10000, fillRate: 0.2 },
  ]);
});

test('without a known capacity there is no fill rate, and never more than full', () => {
  assert.equal(tourFiguresOf(orders, range, () => null).rows[0]?.fillRate, null);
  assert.equal(tourFiguresOf(orders, range, () => 1).rows[0]?.fillRate, 1);
});

test('a discount comes off the tours: only what was collected is reported', () => {
  const promo: TourOrder = {
    status: 'confirmed',
    items: [trip('a', '2027-01-05', 2, 25800)],
    payments: [{ status: 'paid', amountMinor: 20800 }],
    refundedMinor: 0,
  };
  assert.equal(tourFiguresOf([promo], range, () => null).rows[0]?.revenueMinor, 20800);
});

test('collected money is spread over the trips in proportion, to the exact fils', () => {
  const twoTours: TourOrder = {
    status: 'confirmed',
    items: [
      trip('a', '2027-01-05', 2, 10000),
      trip('b', '2027-01-06', 2, 10000),
      trip('c', '2027-01-06', 2, 10000),
    ],
    payments: [{ status: 'paid', amountMinor: 10000 }],
    refundedMinor: 0,
  };
  const { rows } = tourFiguresOf([twoTours], range, () => null);
  const byTour = Object.fromEntries(rows.map((row) => [row.productId, row.revenueMinor]));
  // The fils that do not divide go to the first line.
  assert.deepEqual(byTour, { a: 3334, b: 3333, c: 3333 });
  // A trip outside the range keeps its share: it is not moved onto the ones inside.
  const narrow = tourFiguresOf([twoTours], { from: '2027-01-05', to: '2027-01-05' }, () => null);
  assert.equal(narrow.rows[0]?.revenueMinor, 3334);
});

const order = (
  status: TourOrder['status'],
  refundedMinor: number,
  ...items: TourOrder['items']
) => ({
  status,
  items,
  payments: [paid],
  refundedMinor,
});

test('money kept on a cancelled booking is revenue, with no booking or guests', () => {
  const cancelled = order('cancelled', 20000, trip('a', '2027-01-05', 2, 30000));
  const { rows, totals } = tourFiguresOf([cancelled], range, () => 10);
  assert.deepEqual(rows, [
    { productId: 'a', title: 'Tour a', bookings: 0, guests: 0, revenueMinor: 10000, fillRate: 0 },
  ]);
  assert.deepEqual(totals, { bookings: 0, guests: 0, revenueMinor: 10000, fillRate: 0 });
});

test('revenue is net of refunds on a booking that still travels', () => {
  const partly = order('confirmed', 5000, trip('a', '2027-01-05', 2, 30000));
  assert.equal(tourFiguresOf([partly], range, () => null).totals.revenueMinor, 25000);
});

test('the totals count a booking and its party once, however many tours it has', () => {
  const two = order(
    'confirmed',
    0,
    trip('a', '2027-01-05', 2, 20000),
    trip('b', '2027-01-06', 2, 10000),
  );
  const { totals } = tourFiguresOf([two], range, () => 10);
  assert.deepEqual(totals, { bookings: 1, guests: 2, revenueMinor: 30000, fillRate: 0.2 });
});

test('fill rate counts the seats booked when the caller knows them: a vehicle is one seat', () => {
  const report = tourFiguresOf(
    [
      {
        status: 'confirmed',
        items: [
          {
            productId: 'buggy',
            title: 'Buggy',
            date: '2027-03-02',
            slot: '08:00',
            pax: { adult: 2, child: 0, infant: 0 },
            lineTotalMinor: 1000,
          },
        ],
        payments: [{ status: 'paid', amountMinor: 1000 }],
        refundedMinor: 0,
      },
    ],
    { from: '2027-03-01', to: '2027-03-31' },
    () => 10,
    () => 1,
  );

  assert.equal(report.rows[0]?.fillRate, 0.1);
  assert.equal(report.totals.fillRate, 0.1);
  assert.equal(report.rows[0]?.guests, 2);
});
