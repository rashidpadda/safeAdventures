import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { createServer } from 'http';
import type { AddressInfo } from 'net';
import pinoHttp from 'pino-http';
import { stopMemoryMongo } from '../database/memory-mongo';
import { requestLogOptions } from './request-log.options';

/** The production log options, writing into `lines`. */
function capturingLogger(lines: string[]) {
  return pinoHttp(
    { ...requestLogOptions('production'), level: 'info' },
    { write: (line: string) => lines.push(line) },
  );
}

/**
 * Everything the request log writes for one request: a line from inside the handler and the line
 * for the finished response.
 */
async function loggedFor(
  headers: Record<string, string>,
  replyHeaders: Record<string, string> = {},
  path = '/',
): Promise<Record<string, any>[]> {
  const lines: string[] = [];
  const logger = capturingLogger(lines);
  const server = createServer((req, res) => {
    logger(req, res);
    for (const [name, value] of Object.entries(replyHeaders)) res.setHeader(name, value);
    req.log.info({ req }, 'while handling');
    res.end('ok');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  await fetch(`http://127.0.0.1:${port}${path}`, { headers });
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return lines.map((line) => JSON.parse(line));
}

const SECRET_VALUE = 'value-that-must-not-be-logged';

describe('request log', () => {
  const allowed = {
    'user-agent': 'spec-agent',
    'content-type': 'text/plain',
    'x-request-id': 'request-42',
    'x-forwarded-for': '203.0.113.1',
    'x-client-ip': '203.0.113.1',
  };

  it.each([
    'authorization',
    'cookie',
    'x-proxy-secret',
    'x-vercel-oidc-token',
    'proxy-authorization',
    'x-api-key',
    'stripe-signature',
    'referer',
    'x-not-heard-of-yet',
  ])('never holds the %s request header', async (name) => {
    const lines = await loggedFor({ [name]: SECRET_VALUE });

    expect(lines).toHaveLength(2);
    expect(JSON.stringify(lines)).not.toContain(SECRET_VALUE);
    for (const line of lines) expect(line.req.headers).not.toHaveProperty(name);
  });

  it.each(['set-cookie', 'authorization', 'x-api-key', 'x-not-heard-of-yet'])(
    'never holds the %s response header',
    async (name) => {
      const lines = await loggedFor({}, { [name]: SECRET_VALUE });

      expect(JSON.stringify(lines)).not.toContain(SECRET_VALUE);
    },
  );

  it('keeps the request headers on the list, and the other request fields', async () => {
    const [, finished] = await loggedFor(allowed, {}, '/tours?page=2');

    expect(finished.req.headers).toEqual({ ...allowed, host: expect.any(String) });
    expect(finished.req).toMatchObject({
      id: 'request-42',
      method: 'GET',
      url: '/tours',
      remoteAddress: '127.0.0.1',
    });
    expect(finished).toMatchObject({ responseTime: expect.any(Number) });
  });

  it('drops query strings, which carry emails and tokens', async () => {
    const path = '/orders/lookup?email=guest%40example.test&token=value-that-must-not-be-logged';

    const lines = await loggedFor({}, {}, path);

    expect(JSON.stringify(lines)).not.toMatch(/guest|value-that-must-not-be-logged/);
    for (const line of lines) {
      expect(line.req.url).toBe('/orders/lookup');
      expect(line.req).not.toHaveProperty('query');
    }
  });

  it('keeps the response headers on the list, and the status', async () => {
    const reply = {
      'content-type': 'text/plain',
      'content-length': '2',
      'x-ratelimit-limit': '180',
      'x-ratelimit-remaining': '0',
      'retry-after': '60',
    };

    const [, finished] = await loggedFor({ 'x-request-id': 'request-42' }, reply);

    expect(finished.res).toEqual({
      statusCode: 200,
      headers: { ...reply, 'x-request-id': 'request-42' },
    });
  });
});

describe('request log of a signed-in session', () => {
  jest.setTimeout(120_000);
  const lines: string[] = [];
  const tokens: string[] = [];

  beforeAll(async () => {
    Object.assign(process.env, {
      NODE_ENV: 'test',
      MONGO_MEMORY: 'true',
      SEED_ON_BOOT: 'true',
      ADMIN_EMAIL: 'admin@safeadventures.test',
      ADMIN_PASSWORD: 'SafeAdmin!2026',
    });
    // Imported after the env is set: ConfigModule reads it when the module loads.
    const { AppModule } = await import('../app.module');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    const app = moduleRef.createNestApplication({ logger: false });
    app.use(capturingLogger(lines));
    app.use(cookieParser());
    await app.listen(0, '127.0.0.1');
    const base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;

    const cookiesOf = async (path: string, init: RequestInit) => {
      const response = await fetch(base + path, { method: 'POST', ...init });
      const cookies = response.headers.getSetCookie().map((line) => line.split(';')[0]);
      tokens.push(...cookies.map((cookie) => cookie.slice(cookie.indexOf('=') + 1)));
      return cookies.join('; ');
    };
    const session = await cookiesOf('/auth/login', {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
      }),
    });
    await cookiesOf('/auth/refresh', { headers: { cookie: session } });
    await app.close();
    await stopMemoryMongo();
  });

  it('logs the login and the refresh without any of the tokens they set', () => {
    const logged = lines.join('');

    expect(lines).toHaveLength(2);
    expect(tokens.filter(Boolean).length).toBeGreaterThanOrEqual(4);
    expect(tokens.filter((token) => token && logged.includes(token))).toEqual([]);
  });
});
