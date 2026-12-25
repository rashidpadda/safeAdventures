import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadDashboardClient } from './load-client.ts';

test('only a mocked module in a flagged build has a client here', async () => {
  delete process.env.NEXT_PUBLIC_ADMIN_DATA;
  assert.equal(loadDashboardClient('mock', []), null);
  process.env.NEXT_PUBLIC_ADMIN_DATA = 'mock';
  for (const source of ['legacy', 'unavailable'] as const) {
    assert.equal(loadDashboardClient(source, []), null, source);
  }
  assert.ok(await loadDashboardClient('mock', []));
});

test('a live module gets the API client, whatever the flag', async () => {
  delete process.env.NEXT_PUBLIC_ADMIN_DATA;
  assert.ok(await loadDashboardClient('live', []));
});
