/**
 * One shared "who is signed in?" check for the whole page.
 *
 * The auth cookies are httpOnly, so the page cannot see them. A mark in localStorage (`sa_session`)
 * records that this browser has had a session; without it the header asks nothing, so guests make no
 * request that would answer 401. The mark only decides whether to ask: the API stays the authority.
 *
 * The access cookie lasts 15 minutes and the refresh cookie 30 days, so a 401 from `/v1/me` is
 * followed by one `POST /v1/auth/refresh` and a second try.
 */
import { withStorageLock } from './storage-lock.ts';

const HINT = 'sa_session';
export const SESSION_EVENT = 'sa-session';

let pending: Promise<unknown> | null = null;

export function hasSessionHint(): boolean {
  try {
    return localStorage.getItem(HINT) === '1';
  } catch {
    return false;
  }
}

function setHint(on: boolean) {
  if (hasSessionHint() === on) return;
  try {
    if (on) localStorage.setItem(HINT, '1');
    else localStorage.removeItem(HINT);
  } catch {
    return;
  }
  window.dispatchEvent(new Event(SESSION_EVENT));
}

/** Call after a successful log in or register. */
export function signedIn() {
  pending = null;
  setHint(true);
  // Also when the mark was already there: listeners must ask again.
  window.dispatchEvent(new Event(SESSION_EVENT));
}

/** Call after logging out. */
export function signedOut() {
  pending = null;
  setHint(false);
}

const REFRESH_LOCK = 'sa-refresh';

let refreshing: Promise<boolean> | null = null;

/** Holds the cross-tab lock while `work` runs: Web Locks, else a lock kept in localStorage. */
function withRefreshLock<T>(work: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  return locks
    ? (locks.request(REFRESH_LOCK, work) as Promise<T>)
    : withStorageLock(REFRESH_LOCK, work);
}

async function renew(): Promise<boolean> {
  try {
    // Another tab may have renewed while we waited: the refresh token is rotated on every use, so
    // do not spend one that is already out of date.
    if (hasSessionHint() && (await fetch('/v1/me', { credentials: 'include' })).ok) return true;
    const response = await fetch('/v1/auth/refresh', { method: 'POST', credentials: 'include' });
    if (response.status === 401) setHint(false);
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Renews the access cookie. All callers on a page share one attempt. False when it could not be
 * renewed; the mark is dropped only when the API refused (the session is over).
 */
export function refreshSession(): Promise<boolean> {
  refreshing ??= withRefreshLock(renew).finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/**
 * `fetch` for calls that need a session: a 401 renews the access cookie and repeats the request
 * once. Anything else, or a failed renewal, is returned as it came.
 */
export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const options: RequestInit = { credentials: 'include', ...init };
  const response = await fetch(input, options);
  if (response.status !== 401) return response;
  return (await refreshSession()) ? fetch(input, options) : response;
}

async function ask(): Promise<unknown> {
  try {
    const response = await authFetch('/v1/me');
    if (!response.ok) return null;
    const user = (await response.json()) as unknown;
    setHint(true);
    return user;
  } catch {
    // Offline or the API is down: say nothing about the session, keep the mark.
    return null;
  }
}

let asking = false;

/**
 * The profile, or null. Callers on one page share a single request; `fresh` asks again (after the
 * profile was changed, or before a call whose sign-in is optional). Only a 200 gives a profile.
 */
export function checkSession<T>({ fresh = false }: { fresh?: boolean } = {}): Promise<T | null> {
  if (!pending || (fresh && !asking)) {
    asking = true;
    pending = ask().finally(() => {
      asking = false;
    });
  }
  return pending as Promise<T | null>;
}

/**
 * For calls where signing in is optional (cart, checkout): they never answer 401, an expired access
 * cookie just makes the API treat the customer as a guest. Renews it first. Visitors without the
 * session mark make no request.
 */
export async function ensureSession(): Promise<void> {
  if (hasSessionHint()) await checkSession({ fresh: true });
}
