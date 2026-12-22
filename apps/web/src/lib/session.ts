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

async function ask(): Promise<unknown> {
  try {
    let response = await fetch('/v1/me', { credentials: 'include' });
    if (response.status === 401) {
      const renewed = await fetch('/v1/auth/refresh', { method: 'POST', credentials: 'include' });
      if (renewed.ok) response = await fetch('/v1/me', { credentials: 'include' });
      else if (renewed.status === 401) {
        setHint(false);
        return null;
      }
    }
    if (!response.ok) return null;
    const user = (await response.json()) as unknown;
    setHint(true);
    return user;
  } catch {
    // Offline or the API is down: say nothing about the session, keep the mark.
    return null;
  }
}

/**
 * The profile, or null. Callers on one page share a single request; `fresh` asks again (after the
 * profile was changed). Only a confirmed 200 gives a profile.
 */
export function checkSession<T>({ fresh = false }: { fresh?: boolean } = {}): Promise<T | null> {
  if (fresh || !pending) pending = ask();
  return pending as Promise<T | null>;
}
