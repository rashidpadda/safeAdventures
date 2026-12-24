import assert from 'node:assert/strict';
import { test } from 'node:test';
import { permissionsFor } from '@safeadventures/shared';
import { createOrderFixtures } from '../../../../lib/admin-api/orders/fixtures.ts';
import { cancelOptionsFor, parseAmountMinor, refundMinorFor } from './cancel-choices.ts';

const orders = createOrderFixtures(new Date('2027-01-10T08:00:00Z'));
const order = (number: number) => {
  const found = orders[number - 1];
  assert.ok(found);
  return found;
};
const owner = permissionsFor('owner');

test('a paid booking offers the whole refund, part of it, or none, with no default', () => {
  assert.deepEqual(cancelOptionsFor(order(1), owner), {
    action: 'cancelAndRefund',
    refundableMinor: order(1).totals.totalMinor,
    choices: ['full', 'part', 'none'],
  });
});

test('without the refund permission the money can only be kept', () => {
  assert.deepEqual(cancelOptionsFor(order(1), permissionsFor('reservations'))?.choices, ['none']);
});

test('nothing paid means nothing to choose', () => {
  for (const number of [2, 3, 4]) {
    const options = cancelOptionsFor(order(number), owner);
    assert.deepEqual(options?.choices, ['none'], String(number));
    assert.equal(options?.refundableMinor, 0);
  }
});

test('closed bookings, and people who may not change bookings, get no cancellation', () => {
  assert.equal(cancelOptionsFor(order(5), owner), null);
  assert.equal(cancelOptionsFor(order(6), owner), null);
  assert.equal(cancelOptionsFor(order(1), permissionsFor('finance')), null);
});

test('typed amounts become whole minor units without rounding surprises', () => {
  assert.equal(parseAmountMinor('129'), 12900);
  assert.equal(parseAmountMinor(' 0.29 '), 29);
  assert.equal(parseAmountMinor('64.5'), 6450);
  for (const text of ['', '-1', '1.005', '1,5', 'AED 5', '1e3']) {
    assert.equal(parseAmountMinor(text), null, text);
  }
});

test('the refund sent is exactly the choice, and never more than can be returned', () => {
  assert.equal(refundMinorFor('full', '', 12900), 12900);
  assert.equal(refundMinorFor('none', '50', 12900), 0);
  assert.equal(refundMinorFor('part', '50', 12900), 5000);
  for (const text of ['0', '129.01', 'abc']) {
    assert.equal(refundMinorFor('part', text, 12900), null, text);
  }
});
