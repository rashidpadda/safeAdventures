import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  greetingOf,
  lastSevenDays,
  percentText,
  websiteBookingsOf,
  weekChangeOf,
} from './summary.ts';

test('the change on last week is computed, and absent when last week had nothing', () => {
  assert.equal(weekChangeOf(11200, 10000), 12);
  assert.equal(weekChangeOf(8000, 10000), -20);
  assert.equal(weekChangeOf(0, 10000), -100);
  assert.equal(weekChangeOf(500, 0), null);
});

test('the greeting follows the Gulf clock', () => {
  assert.equal(greetingOf(new Date('2027-01-10T03:00:00Z'), 'Test Staff 01'), 'Good morning, Test');
  assert.equal(greetingOf(new Date('2027-01-10T09:00:00Z'), 'Sam'), 'Good afternoon, Sam');
  assert.equal(greetingOf(new Date('2027-01-10T15:00:00Z'), 'Sam'), 'Good evening, Sam');
});

test('the report covers today and the six days before', () => {
  assert.deepEqual(lastSevenDays('2027-03-02'), { from: '2027-02-24', to: '2027-03-02' });
});

test('a fill rate is a whole percentage, or a dash when unknown', () => {
  assert.equal(percentText(0.555), '56%');
  assert.equal(percentText(0), '0%');
  assert.equal(percentText(null), '—');
});

test('the website line counts only bookings that came from the website', () => {
  const mixed = [
    { source: 'partner', bookings: 3 },
    { source: 'web', bookings: 2 },
  ];
  assert.equal(websiteBookingsOf(mixed), 2);
  assert.equal(websiteBookingsOf([{ source: 'partner', bookings: 3 }]), 0);
  assert.equal(websiteBookingsOf([]), 0);
});
