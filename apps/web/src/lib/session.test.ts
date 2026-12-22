import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { checkSession, hasSessionHint, signedIn, signedOut } from './session.ts';

const store = new Map<string, string>();
let calls: string[] = [];
let answers: Record<string, number[]> = {};

Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  },
  window: { dispatchEvent: () => true },
  fetch: async (url: string) => {
    calls.push(url);
    const status = answers[url]?.shift() ?? 500;
    return { status, ok: status < 300, json: async () => ({ name: 'Sophie' }) };
  },
});

beforeEach(() => {
  signedOut();
  calls = [];
  answers = {};
});

test('a 200 gives the profile, sets the mark and is shared by later callers', async () => {
  answers = { '/v1/me': [200] };
  const [a, b] = await Promise.all([checkSession(), checkSession()]);
  assert.deepEqual(a, { name: 'Sophie' });
  assert.equal(a, b);
  await checkSession();
  assert.deepEqual(calls, ['/v1/me']);
  assert.equal(hasSessionHint(), true);
});

test('an expired access cookie is renewed once, then asked again', async () => {
  answers = { '/v1/me': [401, 200], '/v1/auth/refresh': [201] };
  assert.deepEqual(await checkSession(), { name: 'Sophie' });
  assert.deepEqual(calls, ['/v1/me', '/v1/auth/refresh', '/v1/me']);
});

test('a refused refresh means signed out and drops the mark', async () => {
  signedIn();
  answers = { '/v1/me': [401], '/v1/auth/refresh': [401] };
  assert.equal(await checkSession(), null);
  assert.equal(hasSessionHint(), false);
});

test('a server error keeps the mark: it says nothing about the session', async () => {
  signedIn();
  answers = { '/v1/me': [500] };
  assert.equal(await checkSession(), null);
  assert.equal(hasSessionHint(), true);
});

test('fresh asks again', async () => {
  answers = { '/v1/me': [200, 200] };
  await checkSession();
  await checkSession({ fresh: true });
  assert.equal(calls.length, 2);
});
