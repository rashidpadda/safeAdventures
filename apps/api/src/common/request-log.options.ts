import { randomUUID } from 'crypto';
import type { Options } from 'pino-http';

/**
 * The only headers that are logged. A list of what to hide would let through every credential not
 * thought of yet. `referer` is left out: its query can carry a token.
 */
const REQUEST_HEADERS = [
  'host',
  'user-agent',
  'content-type',
  'content-length',
  'x-request-id',
  'x-forwarded-for',
  'x-client-ip',
];
const RESPONSE_HEADERS = ['content-type', 'content-length', 'x-request-id', 'retry-after'];
const RATE_LIMIT_PREFIX = 'x-ratelimit-';

/** A serialized request or response, keeping the headers `isLogged` accepts. */
function withHeaders<Serialized extends { headers?: Record<string, unknown> }>(
  serialized: Serialized,
  isLogged: (name: string) => boolean,
): Serialized {
  const entries = Object.entries(serialized.headers ?? {}).filter(([name]) => isLogged(name));
  return { ...serialized, headers: Object.fromEntries(entries) };
}

/** A query can name a guest or carry a token (P19), so only the path is logged. */
function withoutQuery<Serialized extends { url?: string; query?: unknown }>(
  serialized: Serialized,
): Serialized {
  return { ...serialized, url: serialized.url?.split('?')[0], query: undefined };
}

/** How each request is logged: its id and path, and only the listed headers. */
export function requestLogOptions(nodeEnv: string | undefined): Options {
  return {
    genReqId: (req, res) => {
      const header = req.headers['x-request-id'];
      const id = (Array.isArray(header) ? header[0] : header) ?? randomUUID();
      res.setHeader('x-request-id', id);
      return id;
    },
    // pino-http hands these the standard serialized form, so every other field is kept.
    serializers: {
      req: (req) => withoutQuery(withHeaders(req, (name) => REQUEST_HEADERS.includes(name))),
      res: (res) =>
        withHeaders(
          res,
          (name) => RESPONSE_HEADERS.includes(name) || name.startsWith(RATE_LIMIT_PREFIX),
        ),
    },
    level: nodeEnv === 'test' ? 'silent' : 'info',
    transport:
      nodeEnv === 'production' || nodeEnv === 'test'
        ? undefined
        : { target: 'pino-pretty', options: { singleLine: true } },
  };
}
