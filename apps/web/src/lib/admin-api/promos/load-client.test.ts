import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadPromosClient } from './load-client.ts';

test('a mocked module has the sample client, a live one the API client', async () => {
  delete process.env.NEXT_PUBLIC_ADMIN_DATA;
  assert.equal(loadPromosClient('mock'), null);
  process.env.NEXT_PUBLIC_ADMIN_DATA = 'mock';
  assert.equal(loadPromosClient('unavailable'), null);
  assert.ok(await loadPromosClient('live'));
  const first = loadPromosClient('mock');
  assert.ok(await first);
  assert.equal(loadPromosClient('mock'), first);
});
