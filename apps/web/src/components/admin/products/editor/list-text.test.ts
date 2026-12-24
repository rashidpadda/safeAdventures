import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fromLines, toLines } from './list-text.ts';

test('a list is edited as one line per item in each language', () => {
  const list = [
    { en: 'Dinner', ar: 'عشاء' },
    { en: 'Water', ar: 'ماء' },
  ];
  assert.equal(toLines(list, 'en'), 'Dinner\nWater');
  assert.deepEqual(fromLines(toLines(list, 'en'), toLines(list, 'ar')), list);
});

test('lines are trimmed, empty pairs are dropped, a missing translation stays empty', () => {
  assert.deepEqual(fromLines(' Dinner \n\nWater', 'عشاء'), [
    { en: 'Dinner', ar: 'عشاء' },
    { en: 'Water', ar: '' },
  ]);
});
