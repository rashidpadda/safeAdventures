import assert from 'node:assert/strict';
import { test } from 'node:test';
import { orderExportQuerySchema } from '@safeadventures/shared';
import { exportQueryOf, filtersFromUrl, urlFromFilters, withFilter } from './list-url.ts';

const from = (query: string) => filtersFromUrl(new URLSearchParams(query));

test('a bare address shows every booking, newest first', () => {
  assert.deepEqual(from(''), { page: 1, pageSize: 25, tab: 'all', sort: '-bookedAt' });
  assert.equal(urlFromFilters(from('')), '');
});

test('the address holds exactly what differs from the default', () => {
  const query = 'q=test&tab=pending&tripFrom=2027-01-01&sort=total&page=3';
  assert.equal(urlFromFilters(from(query)), query);
});

test('one bad value in a hand-edited address is dropped, not the rest', () => {
  assert.deepEqual(from('tab=nonsense&page=-1&q=test&tripFrom=tomorrow'), {
    page: 1,
    pageSize: 25,
    tab: 'all',
    sort: '-bookedAt',
    q: 'test',
  });
  const backwards = from('tripFrom=2027-02-01&tripTo=2027-01-01&tab=completed');
  assert.equal(backwards.tab, 'completed');
  assert.equal(backwards.tripTo, undefined);
});

test('changing a filter returns to the first page; changing the page keeps the filters', () => {
  const third = from('tab=pending&page=3');
  assert.equal(withFilter(third, { q: 'x' }).page, 1);
  assert.deepEqual(withFilter(third, { page: 2 }), { ...third, page: 2 });
  assert.equal(urlFromFilters(withFilter(third, { tab: 'all' })), '');
  assert.equal(urlFromFilters(withFilter(from('q=x'), { q: '' })), '');
});

test('the export takes the filters and leaves the paging out', () => {
  const query = exportQueryOf(from('q=x&tab=pending&page=3'));
  // Compared as it would be sent: absent filters are dropped.
  assert.deepEqual(JSON.parse(JSON.stringify(orderExportQuerySchema.parse(query))), {
    q: 'x',
    tab: 'pending',
    sort: '-bookedAt',
  });
});

test('choosing a date past the other one moves the other with it', () => {
  const to = from('tripTo=2027-01-05');
  assert.deepEqual(withFilter(to, { tripFrom: '2027-01-20' }).tripTo, '2027-01-20');
  const start = from('tripFrom=2027-01-20');
  assert.deepEqual(withFilter(start, { tripTo: '2027-01-05' }).tripFrom, '2027-01-05');
});

test('the chosen tour is kept in the address, and a made-up one is ignored', () => {
  const productId = '000000000000000000002329';
  const read = filtersFromUrl(new URLSearchParams(`productId=${productId}`));
  assert.equal(read.productId, productId);
  assert.equal(urlFromFilters(read), `productId=${productId}`);
  assert.equal(filtersFromUrl(new URLSearchParams('productId=nonsense')).productId, undefined);
});
