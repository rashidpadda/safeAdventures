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
  },
  {
    status: 'confirmed',
    items: [trip('a', '2027-01-05', 3, 30000)],
    payments: [{ status: 'due', amountMinor: 30000 }],
  },
  { status: 'cancelled', items: [trip('a', '2027-01-05', 9, 9)], payments: [paid] },
  { status: 'confirmed', items: [trip('a', '2027-02-01', 9, 9)], payments: [paid] },
];
const range = { from: '2027-01-01', to: '2027-01-07' };

test('each tour counts its bookings, guests and the money collected for it', () => {
  const rows = tourFiguresOf(orders, range, () => 10);
  assert.deepEqual(rows, [
    { productId: 'a', title: 'Tour a', bookings: 2, guests: 5, revenueMinor: 20000, fillRate: 0.5 },
    { productId: 'b', title: 'Tour b', bookings: 1, guests: 2, revenueMinor: 10000, fillRate: 0.2 },
  ]);
});

test('without a known capacity there is no fill rate, and never more than full', () => {
  assert.equal(tourFiguresOf(orders, range, () => null)[0]?.fillRate, null);
  assert.equal(tourFiguresOf(orders, range, () => 1)[0]?.fillRate, 1);
});

test('a discount comes off the tours: only what was collected is reported', () => {
  const promo: TourOrder = {
    status: 'confirmed',
    items: [trip('a', '2027-01-05', 2, 25800)],
    payments: [{ status: 'paid', amountMinor: 20800 }],
  };
  assert.equal(tourFiguresOf([promo], range, () => null)[0]?.revenueMinor, 20800);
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
  };
  const rows = tourFiguresOf([twoTours], range, () => null);
  assert.deepEqual(rows.map((row) => row.revenueMinor).sort(), [3333, 3333, 3334]);
  // A trip outside the range keeps its share: it is not moved onto the ones inside.
  const narrow = tourFiguresOf([twoTours], { from: '2027-01-05', to: '2027-01-05' }, () => null);
  assert.equal(narrow[0]?.revenueMinor, 3333);
});
