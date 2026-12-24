import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keyFor, refundOf } from './refund-form.ts';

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
  const refund = { amountMinor: 100, reason: 'Late' };
  assert.equal(keyFor(keys, 'order-1', refund, make), 'key-1');
  assert.equal(keyFor(keys, 'order-1', refund, make), 'key-1');
  assert.equal(keyFor(keys, 'order-1', { ...refund, amountMinor: 101 }, make), 'key-2');
  assert.equal(keyFor(keys, 'order-1', { ...refund, reason: 'Other' }, make), 'key-3');
  assert.equal(keyFor(keys, 'order-2', refund, make), 'key-4');
});
