import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detailStrings } from './detail/strings.ts';
import { bookingsStrings } from './strings.ts';

/** The same screens will run on real data: only the sample variants may mention samples. */
test('what a live screen says after an action never calls it sample data', () => {
  for (const words of [
    detailStrings.cancelDone('AED 1.00', false),
    detailStrings.voucherOutcome(true, false),
    detailStrings.voucherOutcome(false, false),
    bookingsStrings.exportDone(false),
  ]) {
    assert.doesNotMatch(words, /sample|no money moved/i, words);
  }
});

test('on sample data they say that nothing real happened', () => {
  assert.match(detailStrings.cancelDone('AED 1.00', true), /sample data.*No money moved/);
  assert.match(detailStrings.voucherOutcome(false, true), /Nothing was sent/);
  assert.match(bookingsStrings.exportDone(true), /sample data/);
});
