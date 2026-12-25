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

/** Everything the request log writes for one request with these headers. */
async function loggedFor(headers: Record<string, string>): Promise<string> {
  const lines: string[] = [];
  const logger = capturingLogger(lines);
  const server = createServer((req, res) => {
    logger(req, res);
    res.end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  await fetch(`http://127.0.0.1:${port}/`, { headers });
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return lines.join('');
}

describe('request log', () => {
  it.each(['authorization', 'cookie', 'x-proxy-secret'])(
    'never holds the %s header',
    async (name) => {
      const logged = await loggedFor({ [name]: 'value-that-must-not-be-logged' });

      expect(logged).toContain(name);
      expect(logged).not.toContain('value-that-must-not-be-logged');
    },
  );

  it('keeps the id the request came with', async () => {
    expect(await loggedFor({ 'x-request-id': 'request-42' })).toContain('"id":"request-42"');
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
