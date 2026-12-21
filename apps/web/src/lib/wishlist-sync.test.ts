import assert from 'node:assert/strict';
import { test } from 'node:test';
import { unionSlugs } from './wishlist-sync.ts';

test('union keeps the device order, then adds what only the account has', () => {
  assert.deepEqual(unionSlugs(['a', 'b'], ['b', 'c']), ['a', 'b', 'c']);
});

test('union never drops or repeats a slug', () => {
  assert.deepEqual(unionSlugs([], ['x']), ['x']);
  assert.deepEqual(unionSlugs(['x', 'x'], ['x']), ['x']);
  assert.deepEqual(unionSlugs(['x'], []), ['x']);
});
