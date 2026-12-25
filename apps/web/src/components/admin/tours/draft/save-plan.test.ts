import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTourFixtures } from '../../../../lib/admin-api/tours/fixtures.ts';
import { planSave } from './save-plan.ts';

const [tour] = createTourFixtures();
assert.ok(tour);
const pair = (en: string, ar = '') => ({ en, ar });
const read = { ...tour, highlights: [pair('Water'), pair('Lunch')] };
const froms = { highlights: read.highlights, title: read.title };
const translated = [pair('Water', 'ماء'), pair('Lunch')];

test('an untouched list is saved, with the other fields', () => {
  const plan = planSave({ highlights: translated, durationMinutes: 90 }, froms, read);
  assert.deepEqual(plan.conflicts, []);
  const { updatedAt } = read;
  assert.deepEqual(plan.request, { durationMinutes: 90, highlights: translated, updatedAt });
});

test('a list someone else reordered, added to or removed from is not saved', () => {
  for (const theirs of [
    [pair('Lunch'), pair('Water')],
    [...read.highlights, pair('Dinner')],
    [pair('Water')],
    [pair('Water', 'x'), pair('Lunch')],
  ]) {
    const latest = { ...read, highlights: theirs };
    const plan = planSave({ highlights: translated, durationMinutes: 90 }, froms, latest);
    assert.deepEqual(plan.conflicts, ['highlights']);
    assert.deepEqual(plan.request, { durationMinutes: 90, updatedAt: latest.updatedAt });
    assert.deepEqual(plan.sent, ['durationMinutes']);
  }
});

test('adding or removing rows after a translator saved does not undo the translation', () => {
  const latest = { ...read, highlights: translated };
  for (const mine of [[...read.highlights, pair('Dinner')], [pair('Water')]]) {
    const plan = planSave({ highlights: mine }, froms, latest);
    assert.deepEqual(plan.conflicts, ['highlights']);
    assert.equal(plan.request, null);
  }
});

test('a change someone else already saved counts as saved', () => {
  const latest = { ...read, highlights: translated, durationMinutes: 90 };
  const plan = planSave({ highlights: translated, durationMinutes: 90 }, froms, latest);
  assert.deepEqual(plan.conflicts, []);
  assert.equal(plan.request, null);
  assert.deepEqual(plan.errors, {});
  assert.deepEqual(plan.sent.sort(), ['durationMinutes', 'highlights']);
});

test('a merge the contract refuses is explained, not thrown', () => {
  // My Arabic title lands on a title someone else has meanwhile emptied of English.
  const latest = { ...read, title: pair('') };
  const plan = planSave({ title: { ...read.title, ar: 'عربي' } }, froms, latest);
  assert.equal(plan.request, null);
  assert.ok(plan.errors.title);
});
