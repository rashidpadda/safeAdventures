/**
 * A cross-tab lock for browsers without Web Locks, kept in localStorage as `owner|expiry`.
 *
 * The holder renews the expiry while its work runs, so a closed tab blocks others for at most `ttl`.
 * localStorage has no compare-and-set: a claim is written, then read back after `settle` ms, and the
 * last writer wins. That is best effort, weaker than Web Locks.
 */
type Options = { ttl?: number; poll?: number; settle?: number };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function withStorageLock<T>(
  key: string,
  work: () => Promise<T>,
  { ttl = 5000, poll = 50, settle = 30 }: Options = {},
): Promise<T> {
  const owner = Math.random().toString(36).slice(2);
  const read = () => {
    const [holder, until] = (localStorage.getItem(key) ?? '').split('|');
    return { holder, live: Number(until) > Date.now() };
  };
  const write = () => localStorage.setItem(key, `${owner}|${Date.now() + ttl}`);

  try {
    for (;;) {
      if (!read().live) {
        write();
        await sleep(settle);
        if (read().holder === owner) break;
      }
      await sleep(poll);
    }
  } catch {
    // Storage is blocked: there is nothing to lock with.
    return work();
  }

  const renew = setInterval(() => {
    if (read().holder === owner) write();
  }, ttl / 3);
  try {
    return await work();
  } finally {
    clearInterval(renew);
    if (read().holder === owner) localStorage.removeItem(key);
  }
}
