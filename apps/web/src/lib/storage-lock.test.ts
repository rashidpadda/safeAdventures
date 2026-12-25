import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { refreshSession } from './session.ts';
import { withStorageLock } from './storage-lock.ts';

const store = new Map<string, string>();
let lockedDuringFetch: boolean[] = [];

Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  },
  window: { dispatchEvent: () => true },
  fetch: async () => {
    lockedDuringFetch.push(store.has('sa-refresh'));
    return { status: 201, ok: true };
  },
});
// A browser without Web Locks.
Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });

const fast = { ttl: 60, poll: 5, settle: 2 };
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

beforeEach(() => {
  store.clear();
  lockedDuringFetch = [];
});

test('a second caller waits while the lock is held', async () => {
  const order: string[] = [];
  const job = (name: string) => async () => {
    order.push(`${name} in`);
    await sleep(25);
    order.push(`${name} out`);
  };
  await Promise.all([withStorageLock('k', job('a'), fast), withStorageLock('k', job('b'), fast)]);
  assert.equal(order.length, 4);
  assert.equal(order[0]?.split(' ')[0], order[1]?.split(' ')[0]);
  assert.equal(order[2]?.split(' ')[0], order[3]?.split(' ')[0]);
  assert.equal(store.has('k'), false);
});

test('work longer than the expiry keeps the lock', async () => {
  let running = 0;
  let overlapped = false;
  const job = async () => {
    overlapped ||= ++running > 1;
    await sleep(150);
    running -= 1;
  };
  await Promise.all([withStorageLock('k', job, fast), withStorageLock('k', job, fast)]);
  assert.equal(overlapped, false);
});

test('a lock left by a closed tab is taken over once it is stale', async () => {
  store.set('k', `gone|${Date.now() + 40}`);
  const start = Date.now();
  assert.equal(await withStorageLock('k', async () => 'done', fast), 'done');
  assert.ok(Date.now() - start >= 35);
});

test('the lock is released when the work fails', async () => {
  await assert.rejects(
    withStorageLock('k', async () => Promise.reject(new Error('boom')), fast),
    /boom/,
  );
  assert.equal(store.has('k'), false);
});

test('refreshSession locks through storage when Web Locks are missing', async () => {
  assert.equal(await refreshSession(), true);
  assert.deepEqual(lockedDuringFetch, [true]);
  assert.equal(store.has('sa-refresh'), false);
});
