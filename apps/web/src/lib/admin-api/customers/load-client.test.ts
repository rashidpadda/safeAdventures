import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadCustomersClient } from './load-client.ts';

test('a mocked module has the sample client, a live one the API client', async () => {
  delete process.env.NEXT_PUBLIC_ADMIN_DATA;
  assert.equal(loadCustomersClient('mock'), null);
  process.env.NEXT_PUBLIC_ADMIN_DATA = 'mock';
  assert.equal(loadCustomersClient('unavailable'), null);
  assert.ok(await loadCustomersClient('live'));
  const first = loadCustomersClient('mock');
  assert.ok(await first);
  assert.equal(loadCustomersClient('mock'), first);
});
