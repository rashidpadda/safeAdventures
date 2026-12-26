import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTourFixtures } from '../../../../lib/admin-api/tours/fixtures.ts';
import { changesOf, fieldErrorsOf, fromsAfter, rebasedEdits, withField } from './tour-changes.ts';
import { withKind, withNumber } from './cancellation-edits.ts';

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

test('the same policy with its keys in another order is not a change', () => {
  const { kind, hours, summary } = tour.cancellation;
  assert.deepEqual(changesOf(tour, { cancellation: { summary, hours, kind } }), {});
});

test('a change of policy keeps only what that kind uses', () => {
  const policy = { ...tour.cancellation, percent: 50 };
  assert.deepEqual(withKind(policy, 'non_refundable'), {
    kind: 'non_refundable',
    summary: policy.summary,
  });
  assert.deepEqual(withKind(policy, 'free_until_hours'), {
    kind: 'free_until_hours',
    hours: 24,
    summary: policy.summary,
  });
  assert.equal(withKind(policy, 'partial').percent, 50);
  assert.equal('percent' in withNumber(policy, 'percent', ''), false);
  assert.equal(withNumber(policy, 'hours', '48').hours, 48);
});

test('switching a policy away and back brings the saved figures with it', () => {
  const saved = tour.cancellation;
  const back = withKind(withKind(saved, 'non_refundable', saved), saved.kind, saved);
  assert.deepEqual(changesOf(tour, { cancellation: back }), {});
  assert.equal(withKind(saved, 'partial', saved).hours, 24);
});

test('only what the person changed is kept, so a later read is not undone', () => {
  const edits = withField(tour, {}, 'durationMinutes', 90);
  const elsewhere = { ...tour, slug: 'changed-elsewhere' };
  assert.deepEqual(changesOf(elsewhere, edits), { durationMinutes: 90 });
  assert.deepEqual(withField(tour, edits, 'durationMinutes', tour.durationMinutes), {});
  assert.deepEqual(withField(tour, {}, 'slug', tour.slug), {});
});

test('an edit made on an older read keeps the newer text of the other language', () => {
  const froms = { title: tour.title };
  const edits = { title: { ...tour.title, ar: 'عربي' }, durationMinutes: 90 };
  const later = { ...tour, title: { en: 'Renamed', ar: tour.title.ar } };
  assert.deepEqual(rebasedEdits(edits, froms, later), {
    title: { en: 'Renamed', ar: 'عربي' },
    durationMinutes: 90,
  });
});

test('Arabic left without its English is named as that', () => {
  const errors = fieldErrorsOf({ highlights: [{ en: '', ar: 'عربي' }] });
  assert.equal(errors.highlights, 'Highlights: write the English beside each Arabic text.');
});

test('an emptied required text is asked for by its own message', () => {
  const errors = fieldErrorsOf({ title: { en: '', ar: 'عربي' } });
  assert.equal(errors.title, 'Enter the name in English.');
});

test('an edited list keeps the version it was first edited from', () => {
  const later = { ...tour, highlights: [{ en: 'Theirs', ar: '' }], durationMinutes: 45 };
  const froms = { highlights: tour.highlights, durationMinutes: tour.durationMinutes };
  const edits = { highlights: [], durationMinutes: 90 };
  assert.deepEqual(fromsAfter(edits, froms, 'highlights', later), {
    highlights: tour.highlights,
    durationMinutes: 45,
  });
  assert.deepEqual(fromsAfter({}, froms, 'highlights', later), { highlights: later.highlights });
});

test('the sort order is part of the draft, and checked', () => {
  assert.deepEqual(changesOf(tour, { order: tour.order + 1 }), { order: tour.order + 1 });
  assert.ok(fieldErrorsOf({ order: -1 }).order);
  assert.ok(fieldErrorsOf({ order: Number.NaN }).order);
});
