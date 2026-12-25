import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadOrdersClient } from './load-client.ts';

test('a module that is not live or mocked has no client', () => {
  for (const source of ['legacy', 'unavailable'] as const) {
    assert.equal(loadOrdersClient(source), null, source);
  }
});

test('a mock source alone is not enough: the build must have the flag', () => {
  delete process.env.NEXT_PUBLIC_ADMIN_DATA;
  assert.equal(loadOrdersClient('mock'), null);
});

test('with the flag every screen shares one mock client until the page reloads', async () => {
  process.env.NEXT_PUBLIC_ADMIN_DATA = 'mock';
  const first = await loadOrdersClient('mock');
  assert.ok(first);
  assert.equal(await loadOrdersClient('mock'), first);
});

test('a live module gets the API client, one for the page, whatever the flag', async () => {
  delete process.env.NEXT_PUBLIC_ADMIN_DATA;
  const first = await loadOrdersClient('live');
  assert.ok(first);
  assert.equal(await loadOrdersClient('live'), first);
});
