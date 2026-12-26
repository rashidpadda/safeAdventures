import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadPartnersClient } from './load-client.ts';

test('a mocked module has the sample client, a live one the API client', async () => {
  delete process.env.NEXT_PUBLIC_ADMIN_DATA;
  assert.equal(loadPartnersClient('mock'), null);
  process.env.NEXT_PUBLIC_ADMIN_DATA = 'mock';
  assert.equal(loadPartnersClient('unavailable'), null);
  assert.ok(await loadPartnersClient('live'));
  const first = loadPartnersClient('mock');
  assert.ok(await first);
  assert.equal(loadPartnersClient('mock'), first);
});
