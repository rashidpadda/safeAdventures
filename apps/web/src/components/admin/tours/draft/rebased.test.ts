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

test('a list keeps each row’s untouched language from the latest read', () => {
  const from = [pair('One'), pair('Two')];
  const typed = [pair('One', 'واحد'), pair('Two')];
  const latest = [pair('One'), pair('Second')];
  assert.deepEqual(rebased(typed, from, latest), [pair('One', 'واحد'), pair('Second')]);
});

test('rows added, removed or moved make the typed list the whole answer', () => {
  const from = [pair('One', '1'), pair('Two', '2')];
  const latest = [pair('One', '1'), pair('Two', 'changed')];
  for (const typed of [
    [pair('One', '1')],
    [...from, pair('Three')],
    [pair('Two', '2'), pair('One', '1')],
  ]) {
    assert.deepEqual(rebased(typed, from, latest), typed);
  }
  // A move between rows that have no Arabic yet.
  const bare = [pair('One'), pair('Two')];
  const swapped = [pair('Two'), pair('One')];
  assert.deepEqual(rebased(swapped, bare, [pair('One', 'x'), pair('Two')]), swapped);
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
