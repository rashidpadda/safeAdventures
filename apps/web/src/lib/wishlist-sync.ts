/**
 * The wishlist lives on the device (`sa_wishlist`) so it works without an account. When the visitor
 * is signed in it is also kept on the account: hearts add or remove one slug at a time
 * (`POST` is an add-only union, `DELETE /v1/me/wishlist/:slug` removes one), so a device with an old
 * list can never wipe what was saved elsewhere.
 */
import { authFetch, checkSession, hasSessionHint } from './session.ts';

const KEY = 'sa_wishlist';
const EVENT = 'sa-wishlist';

export function readWishlist(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function writeWishlist(list: string[]) {
  localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(EVENT));
}

/** Local list followed by the server slugs it does not have yet. Order is kept, nothing is dropped. */
export function unionSlugs(local: string[], server: string[]): string[] {
  return [...new Set([...local, ...server])];
}

/**
 * Makes this device's list the account's list. While signed in every heart is sent to the account
 * straight away, so the account is the truth: a safari saved on another device appears here, and
 * one removed there disappears. (At login the device list is first added to the account, so the
 * account list is then the union of both and nothing saved is lost.)
 */
export async function pullWishlist(): Promise<void> {
  try {
    const response = await authFetch('/v1/me/wishlist');
    if (!response.ok) return;
    const { slugs } = (await response.json()) as { slugs?: string[] };
    if (!Array.isArray(slugs)) return;
    const local = readWishlist();
    if (slugs.length !== local.length || slugs.some((slug, i) => slug !== local[i]))
      writeWishlist(slugs);
  } catch {
    // Offline or signed out: the device list stays as it is.
  }
}

/** True when an account session exists. Visitors without the session mark are asked as before. */
async function isSignedIn(): Promise<boolean> {
  if (hasSessionHint()) return (await checkSession()) !== null;
  try {
    return (await fetch('/v1/me', { credentials: 'include' })).ok;
  } catch {
    return false;
  }
}

/**
 * Toggles one safari. The device list changes first so the heart answers at once. A signed-in
 * visitor's change is then sent to the account, and undone if that fails. A guest (no session,
 * or the API cannot be reached to tell) keeps the device list and nothing is sent.
 */
export async function toggleWish(slug: string): Promise<void> {
  const before = readWishlist();
  const adding = !before.includes(slug);
  writeWishlist(adding ? [...before, slug] : before.filter((item) => item !== slug));
  if (!(await isSignedIn())) return;
  try {
    const response = adding
      ? await authFetch('/v1/me/wishlist', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ slugs: [slug] }),
        })
      : await authFetch(`/v1/me/wishlist/${encodeURIComponent(slug)}`, {
          method: 'DELETE',
        });
    if (response.ok) return;
    // The session is over (the refresh was refused): a guest now, who keeps the device list. A 401
    // with the mark still set means it could not be renewed, so the change is rolled back.
    if (response.status === 401 && !hasSessionHint()) return;
  } catch {
    // Fall through to the rollback below.
  }
  // The account did not take the change: put the heart back as it was, and say so.
  const now = readWishlist();
  writeWishlist(adding ? now.filter((item) => item !== slug) : unionSlugs(now, [slug]));
  window.dispatchEvent(new Event('sa-wishlist-error'));
}
