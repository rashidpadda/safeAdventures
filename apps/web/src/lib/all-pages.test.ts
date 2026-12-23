import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allPages } from './all-pages.ts';

const catalog = Array.from({ length: 75 }, (_, i) => `p${i}`);
const get = (page: number) =>
  Promise.resolve({ items: catalog.slice((page - 1) * 60, page * 60), total: catalog.length });

test('reads every page, not only the first', async () => {
  assert.deepEqual(await allPages(get), catalog);
});

test('null when the first page cannot be read', async () => {
  assert.equal(await allPages(() => Promise.resolve(null)), null);
});

test('keeps what it has when a later page fails, and stops on an empty page', async () => {
  const first = await get(1);
  assert.equal((await allPages((n) => Promise.resolve(n === 1 ? first : null)))?.length, 60);
  assert.equal(
    (await allPages((n) => Promise.resolve(n === 1 ? first : { items: [], total: 999 })))?.length,
    60,
  );
});
