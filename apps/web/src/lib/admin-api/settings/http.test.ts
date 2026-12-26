import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { createSiteFixture } from './fixtures.ts';
import { createHttpSettingsClient } from './http.ts';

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

const client = createHttpSettingsClient();

test('each call uses the route and method the API declares', async () => {
  answers(500, {});
  const document = createSiteFixture();

  await client.get();
  await client.save(document);
  await client.history();

  assert.deepEqual(
    sent.map(({ method, url }) => `${method} ${url}`),
    ['GET /v1/admin/site', 'PUT /v1/admin/site', 'GET /v1/admin/audit?entity=site&pageSize=10'],
  );
  assert.deepEqual(sent[1]?.body, document);
});

test('the whole document comes back, not only the business part', async () => {
  const document = createSiteFixture();
  answers(200, document);

  const result = await client.get();

  assert.deepEqual(result, { ok: true, data: document });
});

test('a save on an older version says so', async () => {
  answers(409, { statusCode: 409, code: 'VERSION_CONFLICT', message: 'VERSION_CONFLICT' });

  const result = await client.save(createSiteFixture());

  assert.deepEqual(result, { ok: false, error: 'refused', reason: 'version_conflict' });
});
