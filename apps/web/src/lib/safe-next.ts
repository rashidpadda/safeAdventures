const BASE = 'http://safe-next.invalid';

/**
 * The page to open after logging in, from `?next=`. Only a path on this site is accepted: it must
 * start with a single "/" and resolve to the same origin, so `//evil.example`, `/\evil.example`,
 * `https://evil.example` and `javascript:` all come back as null. A leading `/en` or `/ar` is
 * dropped because the router adds the language itself. Returns path, query and hash.
 */
export function safeNext(value: string | null | undefined): string | null {
  if (typeof value !== 'string' || value.length === 0 || value.length > 300) return null;
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return null;
  // Control characters and whitespace have no place in a path we redirect to.
  if (/[\u0000-\u0020\u007f]/.test(value)) return null;
  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return null;
  }
  if (url.origin !== BASE) return null;
  const path = url.pathname.replace(/^\/(en|ar)(?=\/|$)/, '') || '/';
  if (path.startsWith('//')) return null;
  return `${path}${url.search}${url.hash}`;
}
