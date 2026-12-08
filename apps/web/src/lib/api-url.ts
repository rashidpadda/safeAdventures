/**
 * Base URL of the API service, read at request time.
 *
 * On Vercel, API_URL is injected by the service binding in vercel.json. Bindings exist only at
 * runtime in functions, so this must never be inlined at build time (no next.config `env` entry)
 * and must not be called from middleware. Locally, API_INTERNAL_URL from .env is used.
 */
export function apiUrl(path: string): string {
  const base = process.env.API_URL ?? process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:4000';
  return `${base.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}
