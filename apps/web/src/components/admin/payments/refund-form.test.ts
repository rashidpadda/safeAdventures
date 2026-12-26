import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keyFor, reloadedOutcome, refundOf } from './refund-form.ts';

test('a refund needs an amount within what is left, and a reason', () => {
  assert.deepEqual(refundOf({ amount: '10.50', reason: ' Late ' }, 5000), {
    refund: { amountMinor: 1050, reason: 'Late' },
    errors: {},
  });
  for (const amount of ['', '0', '50.01', '-1', 'ten']) {
    assert.ok(refundOf({ amount, reason: 'x' }, 5000).errors.amount, amount);
  }
  assert.ok(refundOf({ amount: '1', reason: '  ' }, 5000).errors.reason);
});

test('the same refund keeps its key; any change makes a new one', () => {
  let made = 0;
  const make = () => `key-${(made += 1)}`;
  const keys = new Map();
  const refund = { amountMinor: 100, reason: 'Late', refundableMinor: 500 };
  assert.equal(keyFor(keys, 'order-1', refund, make), 'key-1');
  assert.equal(keyFor(keys, 'order-1', refund, make), 'key-1');
  assert.equal(keyFor(keys, 'order-1', { ...refund, amountMinor: 101 }, make), 'key-2');
  assert.equal(keyFor(keys, 'order-1', { ...refund, reason: 'Other' }, make), 'key-3');
  assert.equal(keyFor(keys, 'order-2', refund, make), 'key-4');
  // Less is left than when the key was made: a refund was recorded, so this is another one.
  assert.equal(keyFor(keys, 'order-2', { ...refund, refundableMinor: 400 }, make), 'key-5');
});

test('after no answer, "nothing was recorded" needs every figure unchanged', () => {
  const shown = { refundableMinor: 500, refundedMinor: 0, pendingRefundMinor: 0 };
  const read = (change: object) => reloadedOutcome(shown, { ...shown, ...change });
  assert.equal(read({}), 'none');
  assert.equal(read({ refundableMinor: 200, refundedMinor: 300 }), 'recorded');
  assert.equal(read({ refundableMinor: 200, pendingRefundMinor: 300 }), 'pending');
  assert.equal(read({ pendingRefundMinor: 100 }), 'pending');
  // Confirmed since it was shown: what is left is the same figure, yet money went.
  const pending = { refundableMinor: 599, refundedMinor: 0, pendingRefundMinor: 300 };
  const confirmed = { refundableMinor: 599, refundedMinor: 300, pendingRefundMinor: 0 };
  assert.equal(reloadedOutcome(pending, confirmed), 'recorded');
  // A pending one written off instead.
  assert.equal(reloadedOutcome(pending, { ...pending, pendingRefundMinor: 0 }), 'changed');
});
