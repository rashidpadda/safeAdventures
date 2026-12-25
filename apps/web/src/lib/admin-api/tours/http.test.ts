import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { createHttpToursClient } from './http.ts';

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

const client = createHttpToursClient();
const at = '2027-01-01T00:00:00.000Z';
const P = '/v1/admin/catalog/products';
const R = '/v1/admin/catalog/variants/v1/price-rules';

test('each call uses the route and method the API declares', async () => {
  answers(500, {});

  await client.list();
  await client.listServices();
  await client.get('a/b');
  await client.update('p1', { featured: true, updatedAt: at });
  await client.duplicate('p1');
  await client.remove('p1');
  await client.updateVariant('p1', 'v1', { capacity: 2, updatedAt: at });
  await client.updateAddon('p1', 'a1', { isActive: false });
  await client.updatePriceRule('v1', 'r1', { isActive: false, updatedAt: at });
  await client.deletePriceRule('v1', 'r1');

  assert.deepEqual(
    sent.map(({ method, url }) => `${method} ${url}`),
    [
      `GET ${P}`,
      'GET /v1/admin/catalog/services',
      `GET ${P}/a%2Fb`,
      `PATCH ${P}/p1`,
      `POST ${P}/p1/duplicate`,
      `DELETE ${P}/p1`,
      `PATCH ${P}/p1/variants/v1`,
      `PATCH ${P}/p1/addons/a1`,
      `PATCH ${R}/r1`,
      `DELETE ${R}/r1`,
    ],
  );
});

test('the refusals the screens word come through by name', async () => {
  const refusal = (code: string) => ({ statusCode: 409, code, message: code });
  answers(409, refusal('SLUG_TAKEN'));
  const taken = await client.update('p1', { slug: 'x', updatedAt: at });
  answers(409, refusal('BELOW_TAKEN'));
  const below = await client.updateVariant('p1', 'v1', { capacity: 1, updatedAt: at });
  answers(409, refusal('VERSION_CONFLICT'));
  const stale = await client.updatePriceRule('v1', 'r1', { priority: 2, updatedAt: at });

  const reasons = [taken, below, stale].map((result) =>
    result.ok || result.error !== 'refused' ? result : result.reason,
  );
  assert.deepEqual(reasons, ['slug_taken', 'below_taken', 'version_conflict']);
});

test('a photo is sent as a data URL and comes back as the key for a tour', async () => {
  answers(201, { id: '1'.repeat(24), url: '/v1/assets/abc' });

  const result = await client.uploadImage(
    new File([new Uint8Array([0xff, 0xd8, 0xff])], 'dune.jpg', { type: 'image/jpeg' }),
  );

  assert.deepEqual(result, { ok: true, data: { imageKey: '/v1/assets/abc' } });
  assert.deepEqual(sent[0], {
    method: 'POST',
    url: '/v1/admin/assets',
    body: { name: 'dune.jpg', dataUrl: 'data:image/jpeg;base64,/9j/' },
  });
});
