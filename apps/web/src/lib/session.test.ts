import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import {
  authFetch,
  checkSession,
  ensureSession,
  hasSessionHint,
  signedIn,
  signedOut,
} from './session.ts';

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
  answers = { '/v1/me': [401, 401], '/v1/auth/refresh': [401] };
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

test('authFetch passes anything but a 401 through without refreshing', async () => {
  for (const status of [200, 403, 409, 500]) {
    calls = [];
    answers = { '/v1/x': [status] };
    assert.equal((await authFetch('/v1/x')).status, status);
    assert.deepEqual(calls, ['/v1/x']);
  }
});

test('authFetch refreshes and retries once', async () => {
  answers = { '/v1/x': [401, 200], '/v1/auth/refresh': [201] };
  assert.equal((await authFetch('/v1/x', { method: 'POST' })).status, 200);
  assert.deepEqual(calls, ['/v1/x', '/v1/auth/refresh', '/v1/x']);
});

test('a second 401 is returned: no loop', async () => {
  answers = { '/v1/x': [401, 401], '/v1/auth/refresh': [201] };
  assert.equal((await authFetch('/v1/x')).status, 401);
  assert.equal(calls.filter((url) => url === '/v1/auth/refresh').length, 1);
  assert.equal(calls.length, 3);
});

test('concurrent 401s share one refresh', async () => {
  answers = { '/v1/a': [401, 200], '/v1/b': [401, 200], '/v1/auth/refresh': [201] };
  const [a, b] = await Promise.all([authFetch('/v1/a'), authFetch('/v1/b')]);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.equal(calls.filter((url) => url === '/v1/auth/refresh').length, 1);
});

test('with the mark, /v1/me is tried first: another tab may already have refreshed', async () => {
  signedIn();
  calls = [];
  answers = { '/v1/x': [401, 200], '/v1/me': [200] };
  assert.equal((await authFetch('/v1/x')).status, 200);
  assert.deepEqual(calls, ['/v1/x', '/v1/me', '/v1/x']);
});

test('ensureSession asks nothing without the mark, and asks again with it', async () => {
  await ensureSession();
  assert.deepEqual(calls, []);
  signedIn();
  answers = { '/v1/me': [200, 200] };
  await ensureSession();
  await ensureSession();
  assert.deepEqual(calls, ['/v1/me', '/v1/me']);
});
