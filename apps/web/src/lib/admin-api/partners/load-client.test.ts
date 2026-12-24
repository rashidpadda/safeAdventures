import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadPartnersClient } from './load-client.ts';

test('only a mocked module in a flagged build has a client here, and it is kept', async () => {
  delete process.env.NEXT_PUBLIC_ADMIN_DATA;
  assert.equal(loadPartnersClient('mock'), null);
  process.env.NEXT_PUBLIC_ADMIN_DATA = 'mock';
  for (const source of ['legacy', 'unavailable', 'live'] as const) {
    assert.equal(loadPartnersClient(source), null, source);
  }
  const first = loadPartnersClient('mock');
  assert.ok(await first);
  assert.equal(loadPartnersClient('mock'), first);
});
