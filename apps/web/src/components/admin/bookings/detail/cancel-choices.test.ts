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
    money: 'refund',
    refundableMinor: order(1).totals.totalMinor,
    choices: ['full', 'part', 'none'],
  });
});

test('without the refund permission no refund is offered or named', () => {
  const options = cancelOptionsFor(order(1), permissionsFor('reservations'));
  assert.deepEqual(
    [options?.action, options?.money, options?.choices],
    ['cancel', 'keepOnly', ['none']],
  );
});

test('nothing paid, whatever the status, means a plain cancellation', () => {
  // Order 2 is confirmed and pay on arrival: the status alone would suggest a refund.
  for (const number of [2, 3, 4]) {
    const options = cancelOptionsFor(order(number), owner);
    assert.deepEqual(
      [options?.action, options?.money, options?.refundableMinor, options?.choices],
      ['cancel', 'unpaid', 0, ['none']],
      String(number),
    );
  }
});

test('money already returned in full is not called unpaid', () => {
  const returned = { ...order(1), refundedMinor: order(1).totals.totalMinor };
  assert.equal(cancelOptionsFor(returned, owner)?.money, 'nothingLeft');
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
