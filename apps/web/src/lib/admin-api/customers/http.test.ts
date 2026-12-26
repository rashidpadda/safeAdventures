import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { createHttpCustomersClient } from './http.ts';

const realFetch = globalThis.fetch;
const sent: { method: string; url: string }[] = [];

afterEach(() => {
  globalThis.fetch = realFetch;
});

test('each call uses the route the API declares, without an empty search', async () => {
  globalThis.fetch = async (input, init) => {
    sent.push({ method: init?.method ?? 'GET', url: String(input) });
    return new Response('{}', { status: 500 });
  };
  const client = createHttpCustomersClient();

  await client.list({ q: '', segment: 'returning', sort: '-spend', page: 2 });
  await client.get('a/b');
  await client.exportCsv({ q: 'a b', segment: 'all' });

  assert.deepEqual(sent, [
    { method: 'GET', url: '/v1/admin/customers?segment=returning&sort=-spend&page=2' },
    { method: 'GET', url: '/v1/admin/customers/a%2Fb' },
    { method: 'GET', url: '/v1/admin/customers/export.csv?q=a+b&segment=all' },
  ]);
});
