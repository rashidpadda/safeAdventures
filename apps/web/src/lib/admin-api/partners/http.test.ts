import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { createHttpPartnersClient } from './http.ts';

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

const client = createHttpPartnersClient();
const applications = '/v1/admin/partners/applications';

test('each call uses the route and method the API declares', async () => {
  answers(500, {});

  await client.applications();
  await client.decide('a/b', 'ask', { note: 'Licence' });

  assert.deepEqual(sent, [
    { method: 'GET', url: applications, body: undefined },
    { method: 'POST', url: `${applications}/a%2Fb/ask`, body: { note: 'Licence' } },
  ]);
});

test('a decision already made is named', async () => {
  answers(409, { statusCode: 409, code: 'ALREADY_DECIDED', message: 'ALREADY_DECIDED' });

  const result = await client.decide('a1', 'reject', {});

  assert.deepEqual(result, { ok: false, error: 'refused', reason: 'already_decided' });
});
