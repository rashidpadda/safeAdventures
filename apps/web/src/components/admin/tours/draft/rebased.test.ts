import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rebased } from './rebased.ts';

const pair = (en: string, ar = '') => ({ en, ar });

test('typing Arabic never puts back an older English, and the other way round', () => {
  const from = pair('Old English', '');
  const latest = pair('New English', '');
  assert.deepEqual(rebased(pair('Old English', 'عربي'), from, latest), pair('New English', 'عربي'));
  assert.deepEqual(
    rebased(pair('Typed', ''), from, pair('Old English', 'جديد')),
    pair('Typed', 'جديد'),
  );
});

test('the same box changed by two people is last write wins', () => {
  assert.deepEqual(rebased(pair('Mine'), pair('Old'), pair('Theirs')), pair('Mine'));
});

test('a list is one whole answer: rows are never matched up across reads', () => {
  const from = [pair('Water'), pair('Lunch')];
  const typed = [pair('Water', 'ماء'), pair('Lunch')];
  assert.deepEqual(rebased(typed, from, [pair('Lunch'), pair('Water')]), typed);
  assert.deepEqual(rebased(from, from, typed), typed);
});

test('nested texts and plain values are each their own box', () => {
  const from = { text: pair('Dune'), lat: 1 };
  const typed = { text: pair('Dune', 'كثيب'), lat: 1 };
  const latest = { text: pair('Red dune'), lat: 2 };
  assert.deepEqual(rebased(typed, from, latest), { text: pair('Red dune', 'كثيب'), lat: 2 });
});

test('nothing typed gives the latest read', () => {
  assert.deepEqual(rebased(pair('Old'), pair('Old'), pair('New')), pair('New'));
});
