import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activeSectionId, readMinutes, tocEntries, type LongFormContent } from './long-form.ts';

const page = (paragraph: string): LongFormContent => ({
  title: 'Page',
  sections: [
    { id: 'a', title: 'First', paragraphs: [paragraph] },
    { id: 'b', paragraphs: ['Plain text without a heading.'] },
    { id: 'c', title: 'Third', paragraphs: ['x'], table: { head: ['h'], rows: [['r']] } },
  ],
});

test('readMinutes never drops below one minute', () => {
  assert.equal(readMinutes(page('short')), 1);
});

test('readMinutes rounds up per 200 words, counting tables and bullets', () => {
  const words = Array.from({ length: 450 }, () => 'word').join(' ');
  assert.equal(readMinutes(page(words)), 3);
  const withBullets: LongFormContent = {
    title: 'P',
    inShort: [words],
    sections: [{ id: 'a', paragraphs: [words], bullets: [words] }],
  };
  assert.equal(readMinutes(withBullets), 7);
});

test('tocEntries lists titled sections only, numbered in order', () => {
  assert.deepEqual(tocEntries(page('x')), [
    { id: 'a', title: 'First', n: 1 },
    { id: 'c', title: 'Third', n: 2 },
  ]);
});

test('activeSectionId follows the last section above the offset', () => {
  const tops = [
    { id: 'a', top: 300 },
    { id: 'b', top: 900 },
    { id: 'c', top: 1500 },
  ];
  assert.equal(activeSectionId(tops, 120), 'a');
  assert.equal(activeSectionId([{ id: 'a', top: -200 }, ...tops.slice(1)], 120), 'a');
  assert.equal(activeSectionId([{ id: 'a', top: -900 }, { id: 'b', top: 100 }, tops[2]], 120), 'b');
  assert.equal(
    activeSectionId(
      [
        { id: 'a', top: -900 },
        { id: 'b', top: -50 },
        { id: 'c', top: 90 },
      ],
      120,
    ),
    'c',
  );
  assert.equal(activeSectionId([], 120), null);
});
