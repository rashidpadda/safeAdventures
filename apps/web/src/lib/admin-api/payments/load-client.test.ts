import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadPaymentsClient } from './load-client.ts';

test('only a mocked module in a flagged build has a client here, and it is kept', async () => {
  delete process.env.NEXT_PUBLIC_ADMIN_DATA;
  assert.equal(loadPaymentsClient('mock'), null);
  process.env.NEXT_PUBLIC_ADMIN_DATA = 'mock';
  for (const source of ['legacy', 'unavailable', 'live'] as const) {
    assert.equal(loadPaymentsClient(source), null, source);
  }
  const first = loadPaymentsClient('mock');
  assert.ok(await first);
  assert.equal(loadPaymentsClient('mock'), first);
});
