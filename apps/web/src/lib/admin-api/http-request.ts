/**
 * The one place an admin API answer becomes a `ClientResult` (plan, section 7). Every module's
 * `http` client goes through it.
 */
import type { z } from 'zod';
import { authFetch } from '../session.ts';
import { failed, succeeded, type ClientResult } from './client-result.ts';

export interface RequestOptions<Reason extends string> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** The refusals this call can explain, as the shared contract lists them. */
  reasons?: readonly Reason[];
  /** Codes that refuse this request while another may still change things: the outcome is open. */
  unsettled?: readonly string[];
}

/** Statuses that say the request was understood and nothing changed. */
const REFUSALS = [400, 409, 413, 422, 429];

/** The API writes codes in capitals; the contract's refusal lists are in small letters. */
async function codeIn(response: Response): Promise<string | null> {
  const body = (await response.json().catch(() => null)) as { code?: unknown } | null;
  return typeof body?.code === 'string' ? body.code.toLowerCase() : null;
}

async function failureOf<Data, Reason extends string>(
  response: Response,
  { reasons = [], unsettled = [] }: RequestOptions<Reason>,
): Promise<ClientResult<Data, Reason>> {
  if (response.status === 401) return failed('signedOut');
  if (response.status === 403) return failed('forbidden');
  if (response.status === 404) return failed('notFound');
  if (!REFUSALS.includes(response.status)) return failed('unknown');
  const code = await codeIn(response);
  if (code && unsettled.includes(code)) return failed('unknown');
  const reason = reasons.find((entry) => entry.toLowerCase() === code);
  return { ok: false, error: 'refused', reason };
}

export async function httpRequest<Schema extends z.ZodTypeAny, Reason extends string = never>(
  path: string,
  schema: Schema,
  options: RequestOptions<Reason> = {},
): Promise<ClientResult<z.output<Schema>, Reason>> {
  const { method = 'GET', body } = options;
  try {
    const response = await authFetch(path, {
      method,
      ...(body !== undefined && {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    });
    if (!response.ok) return await failureOf(response, options);
    const answer = schema.safeParse(await response.json());
    // A success that cannot be read may or may not have changed something.
    return answer.success ? succeeded(answer.data) : failed('unknown');
  } catch {
    return failed('unknown');
  }
}

/** A file the API answers with, such as a CSV export. */
export async function httpText(path: string): Promise<ClientResult<string>> {
  try {
    const response = await authFetch(path);
    if (!response.ok) return await failureOf<string, never>(response, {});
    // `response.text()` would drop the byte order mark that Excel needs.
    const decoder = new TextDecoder('utf-8', { ignoreBOM: true });
    return succeeded(decoder.decode(await response.arrayBuffer()));
  } catch {
    return failed('unknown');
  }
}
