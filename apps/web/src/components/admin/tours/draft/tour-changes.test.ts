import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTourFixtures } from '../../../../lib/admin-api/tours/fixtures.ts';
import { changesOf, fieldErrorsOf } from './tour-changes.ts';

const [tour] = createTourFixtures();
assert.ok(tour);

test('only what differs from the saved tour is a change', () => {
  assert.deepEqual(changesOf(tour, {}), {});
  assert.deepEqual(changesOf(tour, { title: { ...tour.title }, durationMinutes: 360 }), {});
  assert.deepEqual(changesOf(tour, { durationMinutes: 90 }), { durationMinutes: 90 });
});

test('a value the contract refuses is named by its field', () => {
  const errors = fieldErrorsOf({ title: { en: ' ', ar: '' }, durationMinutes: Number.NaN });
  assert.deepEqual(Object.keys(errors).sort(), ['durationMinutes', 'title']);
  assert.deepEqual(fieldErrorsOf({ durationMinutes: 90 }), {});
  assert.deepEqual(fieldErrorsOf({}), {});
});
