import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatDay, formatMoment } from './format-date.ts';

test('a trip date keeps its calendar day whatever the browser time zone', () => {
  assert.equal(formatDay('2027-01-09'), 'Sat 9 Jan 2027');
});

test('a moment is shown in Gulf time', () => {
  assert.equal(formatMoment('2027-01-09T21:12:00.000Z'), '10 Jan 2027, 01:12');
});
