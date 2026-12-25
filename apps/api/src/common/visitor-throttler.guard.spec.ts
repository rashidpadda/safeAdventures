/**
 * B2a (D3): every request reaches the API from the web proxy, so limits must count the visitor the
 * proxy names, and only when the proxy proves itself with the shared secret.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import cookieParser from 'cookie-parser';
import { Test } from '@nestjs/testing';
import type { AddressInfo } from 'net';
import { stopMemoryMongo } from '../database/memory-mongo';
import { namedVisitor, VisitorThrottlerGuard } from './visitor-throttler.guard';

jest.setTimeout(120_000);

const SECRET = 'proxy-secret-for-specs';
const LIMIT = 3;
const ACCESS_SECRET = 'access-secret-for-specs';

let app: INestApplication | undefined;

/** A new app each time, so no test inherits another's counts. */
async function start(): Promise<string> {
  Object.assign(process.env, {
    NODE_ENV: 'test',
    MONGO_MEMORY: 'true',
    SEED_ON_BOOT: 'false',
    THROTTLE_LIMIT: String(LIMIT),
    PROXY_SHARED_SECRET: SECRET,
    JWT_ACCESS_SECRET: ACCESS_SECRET,
  });
  // Imported after the env is set: ConfigModule reads it when the module loads.
  const { AppModule } = await import('../app.module');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = moduleRef.createNestApplication({ logger: false });
  app.use(cookieParser());
  await app.listen(0, '127.0.0.1');
  const { port } = app.getHttpServer().address() as AddressInfo;
  return `http://127.0.0.1:${port}/health`;
}

/** The statuses of `count` requests sent one after another with the same headers. */
async function statuses(url: string, headers: Record<string, string>, count = LIMIT + 1) {
  const seen: number[] = [];
  for (let sent = 0; sent < count; sent += 1) {
    seen.push((await fetch(url, { headers })).status);
  }
  return seen;
}

const from = (clientIp: string, secret = SECRET) => ({
  'x-client-ip': clientIp,
  'x-proxy-secret': secret,
});

const WITHIN = [200, 200, 200];
const OVER = [...WITHIN, 429];

afterEach(async () => {
  await app?.close();
  app = undefined;
});

afterAll(async () => {
  await stopMemoryMongo();
});

describe('rate limit behind the web proxy', () => {
  it('gives each visitor the proxy names a separate limit', async () => {
    const url = await start();

    expect(await statuses(url, from('203.0.113.1'))).toEqual(OVER);
    expect(await statuses(url, from('203.0.113.2'))).toEqual(OVER);
  });

  it.each([
    ['no secret', (ip: string) => ({ 'x-client-ip': ip })],
    ['a wrong secret', (ip: string) => from(ip, 'proxy-secret-for-speck')],
    ['a secret of another length', (ip: string) => from(ip, 'guess')],
  ])('ignores the named visitor with %s', async (_case, headersFor) => {
    const url = await start();

    expect(await statuses(url, headersFor('203.0.113.1'))).toEqual(OVER);
    expect(await statuses(url, headersFor('203.0.113.2'), 1)).toEqual([429]);
  });

  it('ignores a named visitor that is not an address', async () => {
    const url = await start();

    expect(await statuses(url, from('visitor-one'))).toEqual(OVER);
    expect(await statuses(url, from('visitor-two'), 1)).toEqual([429]);
    expect(await statuses(url, {}, 1)).toEqual([429]);
  });

  it('counts IPv6 visitors by network, so one visitor cannot rotate addresses', async () => {
    const url = await start();

    expect(await statuses(url, from('2001:db8:1:1::1'))).toEqual(OVER);
    expect(await statuses(url, from('2001:db8:1:1::2'), 1)).toEqual([429]);
    expect(await statuses(url, from('2001:db8:2:1::1'), 1)).toEqual([200]);
  });
});

describe('sign-in', () => {
  it('is still held to the visitor’s ordinary limit when every attempt names a new email', async () => {
    const url = (await start()).replace('/health', '/auth/login');
    const seen: number[] = [];

    for (let sent = 0; sent <= LIMIT; sent += 1) {
      const body = JSON.stringify({ email: `guess-${sent}@example.test`, password: 'x' });
      const headers = { 'content-type': 'application/json' };
      seen.push((await fetch(url, { method: 'POST', headers, body })).status);
    }

    expect(seen.map((status) => status === 429)).toEqual([false, false, false, true]);
  });
});

describe('server renders', () => {
  const render = { 'x-proxy-secret': SECRET, 'x-server-render': '1' };

  it('are not limited when the web server proves itself', async () => {
    const url = await start();

    expect(await statuses(url, render, LIMIT + 3)).toEqual(Array(LIMIT + 3).fill(200));
  });

  it.each([
    ['without the secret', { 'x-server-render': '1' }],
    ['with a wrong secret', { ...render, 'x-proxy-secret': 'proxy-secret-for-speck' }],
    ['with the secret alone', { 'x-proxy-secret': SECRET }],
    ['marked otherwise than "1"', { ...render, 'x-server-render': 'true' }],
  ])('are limited as usual %s', async (_case, headers: Record<string, string>) => {
    const url = await start();

    expect(await statuses(url, headers)).toEqual(OVER);
  });

  it('cannot be claimed for a write', async () => {
    const url = (await start()).replace('/health', '/pricing/quote');
    const seen: number[] = [];

    for (let sent = 0; sent <= LIMIT; sent += 1) {
      seen.push((await fetch(url, { method: 'POST', headers: render })).status);
    }

    // What the handler makes of an empty body does not matter here, only when it is refused.
    expect(seen.map((status) => status === 429)).toEqual([false, false, false, true]);
  });
});

describe('admin requests', () => {
  /** A signed access cookie, as the guard would see it. No route need exist: it is counted first. */
  const staff = (sub: string, secret = ACCESS_SECRET, role = 'admin') => ({
    cookie: `sa_access=${new JwtService().sign({ sub, role }, { secret })}`,
  });
  const adminUrl = async () => (await start()).replace('/health', '/admin/me');
  const isRefused = (seen: number[]) => seen.map((status) => status === 429);
  const LAST_REFUSED = [false, false, false, true];

  it('are counted for each staff member, though they share one address', async () => {
    const url = await adminUrl();

    expect(isRefused(await statuses(url, staff('member-one')))).toEqual(LAST_REFUSED);
    expect(isRefused(await statuses(url, staff('member-two')))).toEqual(LAST_REFUSED);
  });

  it('follow a member to another address', async () => {
    const url = await adminUrl();
    const member = staff('member-one');

    await statuses(url, { ...member, ...from('203.0.113.1') }, LIMIT);

    expect(await statuses(url, { ...member, ...from('203.0.113.2') }, 1)).toEqual([429]);
  });

  it('with a forged token are counted by address, as anyone is', async () => {
    const url = await adminUrl();

    await statuses(url, staff('member-one', 'some-other-secret'), LIMIT);

    expect(await statuses(url, staff('member-two', 'some-other-secret'), 1)).toEqual([429]);
  });

  it('from customers are counted by address, so more accounts buy nothing', async () => {
    const url = await adminUrl();

    await statuses(url, staff('customer-one', ACCESS_SECRET, 'customer'), LIMIT);

    const second = staff('customer-two', ACCESS_SECRET, 'customer');
    expect(await statuses(url, second, 1)).toEqual([429]);
  });

  it('do not give a signed-in caller a second allowance on public routes', async () => {
    const url = await start();

    await statuses(url, staff('member-one'), LIMIT);

    expect(await statuses(url, staff('member-two'), 1)).toEqual([429]);
  });
});

describe('the visitor a request names', () => {
  const headers = { 'x-client-ip': '203.0.113.1', 'x-proxy-secret': SECRET };

  it('is believed with the right secret', () => {
    expect(namedVisitor(headers, SECRET)).toBe('203.0.113.1');
  });

  it('is never believed when no secret is configured, not even against an empty one', () => {
    expect(namedVisitor(headers, '')).toBeNull();
    expect(namedVisitor({ ...headers, 'x-proxy-secret': '' }, '')).toBeNull();
  });

  it('is not read from a repeated header', () => {
    const repeated = { ...headers, 'x-client-ip': ['203.0.113.1', '203.0.113.2'] };

    expect(namedVisitor(repeated, SECRET)).toBeNull();
  });
});

describe('boot warning', () => {
  afterEach(() => jest.restoreAllMocks());

  async function warningsOnBoot(env: Record<string, string>) {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const guard = new VisitorThrottlerGuard(
      [{ ttl: 60_000, limit: LIMIT }],
      { increment: jest.fn() },
      new Reflector(),
      // Not a real ConfigService: that reads process.env before the values it is given.
      { get: (key: string) => env[key] } as ConfigService,
      new JwtService(),
    );
    await guard.onModuleInit();
    return warn.mock.calls.flat().join(' ');
  }

  it('is logged once in production without a secret', async () => {
    const logged = await warningsOnBoot({ NODE_ENV: 'production', PROXY_SHARED_SECRET: '' });

    expect(logged.match(/PROXY_SHARED_SECRET/g)).toHaveLength(1);
  });

  it.each([
    ['in production with a secret', { NODE_ENV: 'production', PROXY_SHARED_SECRET: SECRET }],
    ['outside production', { NODE_ENV: 'development', PROXY_SHARED_SECRET: '' }],
  ])('is not logged %s', async (_case, env) => {
    expect(await warningsOnBoot(env)).toBe('');
  });
});
