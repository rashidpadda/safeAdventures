import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attentionOf, dayFiguresOf, type DayOrder } from './dashboard-figures';

const DATE = '2027-01-10';
const at = (day: string) => `${day}T09:00:00+04:00`;
const item = (date: string, adult: number, slot = '14:30') => ({
  productId: 'p1',
  title: 'Test Safari',
  variant: 'Standard',
  date,
  slot,
  pax: { adult, child: 0, infant: 0 },
});

function order(change: Partial<DayOrder>): DayOrder {
  return {
    id: 'o1',
    reference: 'SA-TEST0001',
    bookedAt: at(DATE),
    status: 'confirmed',
    pickup: 'Test Hotel',
    items: [item(DATE, 2)],
    payments: [{ status: 'paid', amountMinor: 25800, createdAt: at(DATE) }],
    ...change,
  };
}

/** Counted by hand in the comments, so the rules cannot drift. */
const ORDERS: DayOrder[] = [
  // Card, booked today, 2 guests today: revenue 25800.
  order({}),
  // Pay on arrival, unpaid: a booking and 3 guests, but no revenue.
  order({
    id: 'o2',
    items: [item(DATE, 3)],
    payments: [{ status: 'due', amountMinor: 38700, createdAt: at(DATE) }],
  }),
  // Refunded today: money came in (12900) and went back; nobody travels.
  order({
    id: 'o3',
    status: 'refunded',
    items: [item(DATE, 1)],
    payments: [{ status: 'refunded', amountMinor: 12900, createdAt: at(DATE) }],
  }),
  // A failed attempt is neither a booking nor revenue.
  order({
    id: 'o4',
    status: 'failed',
    payments: [{ status: 'failed', amountMinor: 999, createdAt: at(DATE) }],
  }),
  // Booked last week for two trips today: 4 people once, not 8; revenue belongs to last week.
  order({
    id: 'o5',
    bookedAt: at('2027-01-03'),
    items: [item(DATE, 4), item(DATE, 4, '05:00')],
    payments: [{ status: 'paid', amountMinor: 51600, createdAt: at('2027-01-03') }],
  }),
];
const REFUNDS = [
  { amountMinor: 12900, createdAt: at(DATE) },
  { amountMinor: 500, createdAt: at('2027-01-09') },
];

test('the day adds up to the hand count', () => {
  const figures = dayFiguresOf(ORDERS, REFUNDS, DATE);
  assert.equal(figures.revenueMinor, 25800 + 12900);
  assert.equal(figures.revenueSameDayLastWeekMinor, 51600);
  assert.equal(figures.newBookings, 3);
  assert.equal(figures.guestsToday, 2 + 3 + 4);
  assert.equal(figures.refundsMinor, 12900);
  assert.equal(figures.refundsCount, 1);
});

test('departures are grouped by time, tour and package, earliest first', () => {
  const { departures } = dayFiguresOf(ORDERS, [], DATE);
  assert.deepEqual(
    departures.map((row) => [row.time, row.guests]),
    [
      ['05:00', 4],
      ['14:30', 2 + 3 + 4],
    ],
  );
});

test('a day with nothing on it is all zeros', () => {
  const figures = dayFiguresOf(ORDERS, REFUNDS, '2027-03-01');
  assert.deepEqual(figures.departures, []);
  assert.equal(figures.guestsToday + figures.revenueMinor + figures.newBookings, 0);
});

test('attention lists failed payments of the last week and upcoming trips without pickup', () => {
  const orders = [
    order({ id: 'a', status: 'failed' }),
    order({ id: 'b', status: 'failed', bookedAt: at('2027-01-01') }),
    order({ id: 'c', pickup: '', items: [item('2027-01-12', 1)] }),
    order({ id: 'd', pickup: '', items: [item('2027-01-02', 1)] }),
  ];
  assert.deepEqual(
    attentionOf(orders, DATE).map((entry) => [entry.type, entry.orderId]),
    [
      ['payment_failed', 'a'],
      ['no_pickup', 'c'],
    ],
  );
});
