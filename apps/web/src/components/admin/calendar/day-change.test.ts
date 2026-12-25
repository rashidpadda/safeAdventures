import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AvailabilityDay } from '@safeadventures/shared';
import { dayChangeOf, departureKey } from './day-change.ts';

const first = { variantId: 'a'.repeat(24), slot: '14:30' };
const second = { variantId: 'b'.repeat(24), slot: '15:00' };
const figures = { unit: 'seats' as const, capacity: 40, booked: 10, held: 0, partnerHold: 4 };
const day: AvailabilityDay = {
  date: '2027-01-09',
  isClosed: false,
  slots: [
    { ...first, ...figures },
    { ...second, ...figures },
  ],
};
const tour = 'c'.repeat(24);

test('nothing typed, or typed back, sends nothing', () => {
  assert.equal(dayChangeOf(tour, day, {}), null);
  const same = { seats: { [departureKey(first)]: { capacity: '40' } }, note: '  ' };
  assert.equal(dayChangeOf(tour, day, same), null);
});

test('only the departures and boxes that changed are sent', () => {
  const change = dayChangeOf(tour, day, {
    seats: { [departureKey(second)]: { capacity: '45' } },
    isClosed: true,
    note: 'Leave early.',
  });
  assert.deepEqual(change?.request, {
    productId: tour,
    isClosed: true,
    note: 'Leave early.',
    slots: [{ ...second, capacity: 45 }],
  });
  assert.deepEqual(change?.wrong, []);
});

test('a box that is not a whole number is named', () => {
  for (const partnerHold of ['', '-1', '2.5', '0x10']) {
    const edits = { seats: { [departureKey(first)]: { partnerHold } } };
    assert.deepEqual(dayChangeOf(tour, day, edits)?.wrong, [`${departureKey(first)}|partnerHold`]);
  }
});

test('an emptied note is cleared', () => {
  const noted = { ...day, note: 'Old' };
  assert.equal(dayChangeOf(tour, noted, { note: '' })?.request.note, null);
});
