import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AvailabilityDay } from '@safeadventures/shared';
import {
  bookedFigures,
  dayFigures,
  monthGrid,
  monthsNeeded,
  shiftMonth,
  weekDates,
} from './calendar-view.ts';

const slot = {
  variantId: 'a'.repeat(24),
  slot: '14:30',
  unit: 'seats' as const,
  held: 0,
  partnerHold: 0,
};
const day = (booked: number, extra: Partial<AvailabilityDay> = {}): AvailabilityDay => ({
  date: '2027-01-09',
  isClosed: false,
  slots: [{ ...slot, capacity: 100, booked }],
  ...extra,
});

test('a month is laid out in whole weeks that start on Monday', () => {
  const weeks = monthGrid('2027-01');
  assert.equal(weeks[0]?.indexOf('2027-01-01'), 4);
  assert.ok(weeks.every((week) => week.length === 7));
  assert.equal(weeks.flat().filter(Boolean).length, 31);
});

test('the week of a date runs Monday to Sunday, across months', () => {
  assert.deepEqual(weekDates('2027-01-01'), [
    '2026-12-28',
    '2026-12-29',
    '2026-12-30',
    '2026-12-31',
    '2027-01-01',
    '2027-01-02',
    '2027-01-03',
  ]);
  assert.deepEqual(monthsNeeded('2027-01-01', 'week'), ['2026-12', '2027-01']);
  assert.deepEqual(monthsNeeded('2027-01-01', 'month'), ['2027-01']);
});

test('moving a month lands on its first day', () => {
  assert.equal(shiftMonth('2027-01-31', 1), '2027-02-01');
  assert.equal(shiftMonth('2027-01-15', -1), '2026-12-01');
});

test('cars are never added to seats', () => {
  const cars = { ...slot, unit: 'vehicles' as const, capacity: 6, booked: 6 };
  const mixed = { ...day(60), slots: [{ ...slot, capacity: 100, booked: 60 }, cars] };
  assert.deepEqual(dayFigures(mixed), { seatsLeft: 40, carsLeft: 0, level: 'low' });
  const onlyCars = { ...day(0), slots: [cars] };
  assert.deepEqual(dayFigures(onlyCars), { seatsLeft: null, carsLeft: 0, level: 'high' });
});

test('a day is judged by all the seats taken, partner holds included', () => {
  assert.deepEqual(dayFigures(day(60)), { seatsLeft: 40, carsLeft: null, level: 'low' });
  assert.equal(dayFigures(day(70)).level, 'mid');
  assert.equal(dayFigures(day(90)).level, 'high');
  const held = { ...day(60), slots: [{ ...slot, capacity: 100, booked: 60, partnerHold: 30 }] };
  assert.deepEqual(dayFigures(held), { seatsLeft: 10, carsLeft: null, level: 'high' });
  assert.equal(dayFigures(day(0, { isClosed: true })).level, 'closed');
});

test('the headline counts what is booked, seats and cars apart', () => {
  const cars = { ...slot, unit: 'vehicles' as const, capacity: 6, booked: 3 };
  const mixed = { ...day(60), slots: [{ ...slot, capacity: 100, booked: 60 }, cars] };
  assert.deepEqual(bookedFigures(mixed), [
    { unit: 'seats', booked: 60, capacity: 100 },
    { unit: 'vehicles', booked: 3, capacity: 6 },
  ]);
});
