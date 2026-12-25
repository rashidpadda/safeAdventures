import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BLANK_TOUR, requestOf, slugFrom, type NewTourForm } from './new-tour-form.ts';

const FILLED: NewTourForm = {
  ...BLANK_TOUR,
  title: ' Sunrise Safari ',
  slug: 'sunrise-safari',
  categorySlug: 'desert-safaris',
  meetingText: 'Hotel lobby',
  latitude: '25.2',
  longitude: '55.27',
  durationMinutes: '360',
  imageKey: 'dune-cars',
};

test('the web address is made from the title', () => {
  assert.equal(slugFrom('  Sunrise Safari & BBQ!  '), 'sunrise-safari-bbq');
  assert.equal(slugFrom('رحلة'), '');
  assert.equal(slugFrom(`${'a'.repeat(79)} b`), 'a'.repeat(79));
});

test('a filled form becomes a request with the optional texts empty', () => {
  const built = requestOf(FILLED);
  assert.ok(built.request);
  assert.equal(built.request.title.en, 'Sunrise Safari');
  assert.deepEqual(built.request.summary, { en: '', ar: '' });
  assert.deepEqual(built.request.meetingPoint, {
    lat: 25.2,
    lng: 55.27,
    text: { en: 'Hotel lobby', ar: '' },
  });
  assert.equal(built.request.cancellation.hours, 24);
});

test('a blank form names every box that is missing, and reads no blank as zero', () => {
  const built = requestOf({ ...BLANK_TOUR, cancellationHours: '' });
  assert.deepEqual(
    [...(built.wrong ?? [])].sort(),
    [
      'categorySlug',
      'durationMinutes',
      'hours',
      'imageKey',
      'latitude',
      'longitude',
      'meetingText',
      'slug',
      'title',
    ].sort(),
  );
});

test('each kind of cancellation sends only its own figures', () => {
  const never = requestOf({ ...FILLED, cancellationKind: 'non_refundable' });
  assert.deepEqual(never.request?.cancellation, {
    kind: 'non_refundable',
    summary: { en: '', ar: '' },
  });
  assert.deepEqual(requestOf({ ...FILLED, cancellationKind: 'partial' }).wrong, ['percent']);
});
