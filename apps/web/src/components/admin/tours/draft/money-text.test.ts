import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aedToMinor, minorToAed } from './money-text.ts';

test('typed dirhams become exact fils', () => {
  const cases: [string, number][] = [
    ['129', 12900],
    ['129.5', 12950],
    ['129.05', 12905],
    ['0.29', 29],
    ['1.15', 115],
    [' 4.10 ', 410],
    ['0', 0],
  ];
  for (const [typed, minor] of cases) assert.equal(aedToMinor(typed), minor, typed);
});

test('anything that is not an amount with at most two decimals is refused', () => {
  for (const typed of ['', '1.005', '1,000', '-5', '1e3', '12.', '.5', 'abc', '10000000']) {
    assert.equal(aedToMinor(typed), null, typed);
  }
});

test('fils are written back exactly', () => {
  for (const minor of [0, 5, 29, 115, 12900, 99999999]) {
    assert.equal(aedToMinor(minorToAed(minor)), minor);
  }
  assert.equal(minorToAed(12950), '129.50');
});
