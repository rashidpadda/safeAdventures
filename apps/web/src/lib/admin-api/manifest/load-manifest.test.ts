import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { loadManifest } from './load-manifest.ts';

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.NEXT_PUBLIC_ADMIN_DATA;
});

test('a normal build asks the API for the day', async () => {
  const urls: string[] = [];
  globalThis.fetch = async (input) => {
    urls.push(String(input));
    return new Response('[]', { status: 200 });
  };

  assert.deepEqual(await loadManifest('2027-03-10'), { ok: true, data: [] });
  assert.deepEqual(urls, ['/v1/admin/availability/2027-03-10/manifest']);
});

test('a mock build answers from the sample departures, asking nothing', async () => {
  process.env.NEXT_PUBLIC_ADMIN_DATA = 'mock';
  globalThis.fetch = async () => {
    throw new Error('no request expected');
  };

  assert.equal((await loadManifest('2027-03-10')).ok, true);
});
