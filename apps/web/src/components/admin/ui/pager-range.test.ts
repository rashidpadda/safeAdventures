import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pageItems, pageRange } from './pager-range.ts';

test('a short list shows every page', () => {
  assert.deepEqual(pageItems(1, 1), [1]);
  assert.deepEqual(pageItems(3, 5), [1, 2, 3, 4, 5]);
});

test('a long list keeps the first, the last and the neighbours of the current page', () => {
  assert.deepEqual(pageItems(1, 107), [1, 2, 3, 'gap', 107]);
  assert.deepEqual(pageItems(50, 107), [1, 'gap', 49, 50, 51, 'gap', 107]);
  assert.deepEqual(pageItems(107, 107), [1, 'gap', 105, 106, 107]);
});

test('a gap never hides only one page', () => {
  assert.deepEqual(pageItems(4, 10), [1, 2, 3, 4, 5, 'gap', 10]);
  assert.deepEqual(pageItems(7, 10), [1, 'gap', 6, 7, 8, 9, 10]);
});

test('the range names the first and last row on the page', () => {
  assert.deepEqual(pageRange(1, 25, 60), { first: 1, last: 25, pageCount: 3, page: 1 });
  assert.deepEqual(pageRange(3, 25, 60), { first: 51, last: 60, pageCount: 3, page: 3 });
  assert.deepEqual(pageRange(1, 25, 0), { first: 0, last: 0, pageCount: 1, page: 1 });
});

test('a page past the end shows the last page', () => {
  assert.deepEqual(pageRange(11, 10, 10), { first: 1, last: 10, pageCount: 1, page: 1 });
});
