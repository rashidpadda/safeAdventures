import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadToursClient } from './load-client.ts';

test('only a mocked module in a flagged build has a client here, and it is kept', async () => {
  delete process.env.NEXT_PUBLIC_ADMIN_DATA;
  assert.equal(loadToursClient('mock'), null);
  process.env.NEXT_PUBLIC_ADMIN_DATA = 'mock';
  for (const source of ['legacy', 'unavailable'] as const) {
    assert.equal(loadToursClient(source), null, source);
  }
  const first = loadToursClient('mock');
  assert.ok(await first);
  assert.equal(loadToursClient('mock'), first);
});

test('a live module gets the API client, one for the page, whatever the flag', async () => {
  delete process.env.NEXT_PUBLIC_ADMIN_DATA;
  const first = loadToursClient('live');
  assert.ok(await first);
  assert.equal(loadToursClient('live'), first);
});
