import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gulfDate, orderTabsOf } from './order-tabs';

const today = '2027-01-10';
const tabs = (status: Parameters<typeof orderTabsOf>[0]['status'], dates: string[], pickup = 'H') =>
  orderTabsOf({ status, dates, pickup }, today);

test('today is the day in the Gulf, four hours ahead of UTC', () => {
  assert.equal(gulfDate(new Date('2027-01-09T19:59:59Z')), '2027-01-09');
  assert.equal(gulfDate(new Date('2027-01-09T20:00:00Z')), '2027-01-10');
});

test('a booked trip is upcoming until its last day has passed', () => {
  for (const status of ['confirmed', 'paid'] as const) {
    assert.deepEqual(tabs(status, ['2027-01-10']), ['all', 'upcoming']);
    assert.deepEqual(tabs(status, ['2027-01-01', '2027-01-12']), ['all', 'upcoming']);
    assert.deepEqual(tabs(status, ['2027-01-09']), ['all', 'completed']);
  }
});

test('an upcoming trip without a pickup also needs one', () => {
  assert.deepEqual(tabs('confirmed', ['2027-01-11'], '  '), ['all', 'upcoming', 'needs_pickup']);
  assert.deepEqual(tabs('confirmed', ['2027-01-01'], ''), ['all', 'completed']);
});

test('unpaid, cancelled and failed orders are never upcoming or completed', () => {
  assert.deepEqual(tabs('pending_payment', ['2027-01-11'], ''), ['all', 'pending']);
  for (const status of ['cancelled', 'refunded', 'partially_refunded'] as const) {
    assert.deepEqual(tabs(status, ['2027-01-11']), ['all', 'cancelled'], status);
  }
  assert.deepEqual(tabs('failed', ['2027-01-11']), ['all']);
});
