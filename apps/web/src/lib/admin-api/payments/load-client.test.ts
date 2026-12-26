import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadPaymentsClient } from './load-client.ts';

test('a mocked module has the sample client, a live one the API client', async () => {
  delete process.env.NEXT_PUBLIC_ADMIN_DATA;
  assert.equal(loadPaymentsClient('mock'), null);
  process.env.NEXT_PUBLIC_ADMIN_DATA = 'mock';
  assert.equal(loadPaymentsClient('unavailable'), null);
  assert.ok(await loadPaymentsClient('live'));
  const first = loadPaymentsClient('mock');
  assert.ok(await first);
  assert.equal(loadPaymentsClient('mock'), first);
});
