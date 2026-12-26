import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { createHttpPromosClient } from './http.ts';

const realFetch = globalThis.fetch;
const sent: { method: string; url: string; body?: unknown }[] = [];

function answers(status: number, body: unknown) {
  sent.length = 0;
  globalThis.fetch = async (input, init) => {
    const request = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    sent.push({ method: init?.method ?? 'GET', url: String(input), body: request });
    return new Response(JSON.stringify(body), { status });
  };
}

afterEach(() => {
  globalThis.fetch = realFetch;
});

const client = createHttpPromosClient();
const code = {
  code: 'TEST10',
  discount: { type: 'percent' as const, percent: 10 },
  minSpendMinor: 0,
  usageLimit: 50,
  perGuestLimit: null,
  isFirstBookingOnly: false,
  minPax: 1,
  productSlugs: [],
};
const change = { updatedAt: '2027-01-01T10:00:00.000Z', isActive: false };

test('each call uses the route and method the API declares', async () => {
  answers(500, {});

  await client.list();
  await client.stats(30);
  await client.create(code);
  await client.update('a/b', change);

  assert.deepEqual(sent, [
    { method: 'GET', url: '/v1/admin/promos', body: undefined },
    { method: 'GET', url: '/v1/admin/promos/stats?days=30', body: undefined },
    { method: 'POST', url: '/v1/admin/promos', body: code },
    { method: 'PATCH', url: '/v1/admin/promos/a%2Fb', body: change },
  ]);
});

test('the refusals the screen words come through by name', async () => {
  for (const reason of ['code_taken', 'limit_below_used', 'version_conflict']) {
    const name = reason.toUpperCase();
    answers(409, { statusCode: 409, code: name, message: name });

    const result = await client.update('p1', change);

    assert.deepEqual(result, { ok: false, error: 'refused', reason });
  }
});
