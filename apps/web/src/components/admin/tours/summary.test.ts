import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTourFixtures } from '../../../lib/admin-api/tours/fixtures.ts';
import { groupOf, liveSummaryOf, toursIn } from './summary.ts';

const tours = createTourFixtures();

test('safaris are one group, every other type is an experience', () => {
  assert.equal(groupOf({ type: 'safari' }), 'safaris');
  assert.equal(groupOf({ type: 'tour' }), 'experiences');
  assert.equal(groupOf({ type: 'ticket' }), 'experiences');
});

test('a group lists its tours in their order, hidden ones included', () => {
  assert.deepEqual(
    toursIn([...tours].reverse(), 'experiences').map((tour) => tour.title.en),
    ['Test Balloon Flight', 'Test Hidden City Tour'],
  );
});

test('the summary counts only live tours, and speaks of one in the singular', () => {
  assert.equal(liveSummaryOf(tours), '3 safaris and 1 experience live · prices include 5% VAT');
});
