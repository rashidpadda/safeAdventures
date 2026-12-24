import assert from 'node:assert/strict';
import { test } from 'node:test';
import { movedBy, replacedAt, withoutBlankRows, without } from './list-edits.ts';

const rows = ['a', 'b', 'c'];

test('a row moves one place and stops at the ends', () => {
  assert.deepEqual(movedBy(rows, 1, -1), ['b', 'a', 'c']);
  assert.deepEqual(movedBy(rows, 1, 1), ['a', 'c', 'b']);
  assert.deepEqual(movedBy(rows, 0, -1), rows);
  assert.deepEqual(movedBy(rows, 2, 1), rows);
});

test('a row is replaced or removed without touching the others', () => {
  assert.deepEqual(replacedAt(rows, 1, 'x'), ['a', 'x', 'c']);
  assert.deepEqual(without(rows, 1), ['a', 'c']);
});

test('rows with nothing in either language are not saved', () => {
  const text = (en: string, ar = '') => ({ en, ar });
  assert.deepEqual(
    withoutBlankRows({
      highlights: [text('Kept'), text('  '), text('', 'محفوظ')],
      faqs: [
        { q: text(''), a: text('') },
        { q: text('Why?'), a: text('') },
      ],
      durationMinutes: 90,
    }),
    {
      highlights: [text('Kept'), text('', 'محفوظ')],
      faqs: [{ q: text('Why?'), a: text('') }],
      durationMinutes: 90,
    },
  );
});
