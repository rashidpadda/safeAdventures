import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { createHttpDashboardClient } from './http.ts';

const realFetch = globalThis.fetch;
const urls: string[] = [];

afterEach(() => {
  globalThis.fetch = realFetch;
});

test('the dashboard and the tour report ask the routes the API declares', async () => {
  urls.length = 0;
  globalThis.fetch = async (input) => {
    urls.push(String(input));
    return new Response('{}', { status: 403 });
  };
  const client = createHttpDashboardClient();

  const day = await client.dashboard({ date: '2027-03-10' });
  await client.tourReport({ from: '2027-03-04', to: '2027-03-10' });

  assert.deepEqual(day, { ok: false, error: 'forbidden' });
  assert.deepEqual(urls, [
    '/v1/admin/dashboard?date=2027-03-10',
    '/v1/admin/reports/tours?from=2027-03-04&to=2027-03-10',
  ]);
});
