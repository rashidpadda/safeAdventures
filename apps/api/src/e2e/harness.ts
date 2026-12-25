import { INestApplication, type Type } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { getOptionsToken } from '@nestjs/throttler';
import type { AddressInfo } from 'net';
import { configureApp } from '../configure-app';
import { stopMemoryMongo } from '../database/memory-mongo';
import { MailService } from '../notifications/mail.service';

export const ADMIN = { email: 'admin@safeadventures.test', password: 'SafeAdmin!2026' };

export interface SentMail {
  to: string;
  name: string;
  reference: string;
  total: string;
  lines: string[];
  heading: string;
  preview: string;
}

/** Real voucher PDFs, but emails are captured in memory instead of hitting SMTP or the outbox folder. */
export class CaptureMail extends MailService {
  readonly sent: SentMail[] = [];

  /** Set false to stand for a mail server that cannot be reached. */
  isDelivering = true;

  override async sendBooking(input: SentMail) {
    this.sent.push(input);
    return this.isDelivering;
  }
}

export interface TestApp {
  app: INestApplication;
  base: string;
  mail: CaptureMail;
  close: () => Promise<void>;
}

/**
 * `modules` registers ones the app does not have yet (ADR 8). Listed first, their routes answer
 * before a legacy route of the same path.
 */
export async function startApp(
  overrides: Record<string, string> = {},
  modules: (() => Promise<Type>)[] = [],
): Promise<TestApp> {
  Object.assign(process.env, {
    NODE_ENV: 'test',
    MONGO_MEMORY: 'true',
    REDIS_ENABLED: 'false',
    SEED_ON_BOOT: 'true',
    // Also raises the strict limits, which are taken from it.
    THROTTLE_LIMIT: '100000',
    PAYMENT_PROVIDER: 'dev',
    STRIPE_SECRET_KEY: '',
    STRIPE_WEBHOOK_SECRET: '',
    ADMIN_EMAIL: ADMIN.email,
    ADMIN_PASSWORD: ADMIN.password,
    WEB_ORIGIN: 'http://localhost:3000',
    ...overrides,
  });
  // Import after the env is set: ConfigModule.forRoot reads it when app.module loads.
  const { AppModule } = await import('../app.module');
  let mail: CaptureMail | undefined;
  const extra = await Promise.all(modules.map((load) => load()));
  const moduleRef = await Test.createTestingModule({ imports: [...extra, AppModule] })
    .overrideProvider(MailService)
    .useFactory({
      factory: (config: ConfigService) => {
        mail = new CaptureMail(config);
        return mail;
      },
      inject: [ConfigService],
    })
    // The suite sends a few hundred requests from one IP; production keeps 180/min.
    .overrideProvider(getOptionsToken())
    .useValue([{ ttl: 60_000, limit: 100_000 }])
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({
    rawBody: true,
    logger: false,
  });
  configureApp(app);
  await app.listen(0, '127.0.0.1');
  const { port } = app.getHttpServer().address() as AddressInfo;
  return {
    app,
    base: `http://127.0.0.1:${port}/v1`,
    mail: mail!,
    close: async () => {
      await app.close();
      await stopMemoryMongo();
    },
  };
}

export interface Reply<T = any> {
  status: number;
  body: T;
  headers: Headers;
  raw: Buffer;
}

/** One browser: keeps its own cookie jar, like a private window. */
export class Client {
  readonly cookies = new Map<string, string>();

  constructor(private readonly base: string) {}

  get(path: string) {
    return this.send('GET', path);
  }

  post(path: string, body?: unknown) {
    return this.send('POST', path, body);
  }

  patch(path: string, body?: unknown) {
    return this.send('PATCH', path, body);
  }

  delete(path: string) {
    return this.send('DELETE', path);
  }

  async send<T = any>(method: string, path: string, body?: unknown): Promise<Reply<T>> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (this.cookies.size) {
      headers.cookie = [...this.cookies].map(([key, value]) => `${key}=${value}`).join('; ');
    }
    const res = await fetch(this.base + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const line of res.headers.getSetCookie()) {
      const [pair] = line.split(';');
      const at = pair.indexOf('=');
      const key = pair.slice(0, at).trim();
      const value = pair.slice(at + 1).trim();
      const expired = /expires=Thu, 01 Jan 1970/i.test(line) || /max-age=0/i.test(line);
      if (!value || expired) this.cookies.delete(key);
      else this.cookies.set(key, value);
    }
    const raw = Buffer.from(await res.arrayBuffer());
    let parsed: unknown = raw.toString('utf8');
    if ((res.headers.get('content-type') ?? '').includes('application/json')) {
      parsed = raw.length ? JSON.parse(raw.toString('utf8')) : null;
    }
    return { status: res.status, body: parsed as T, headers: res.headers, raw };
  }
}

/** Today in Gulf Standard Time, as YYYY-MM-DD. */
export function dubaiToday(): string {
  return new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function weekday(iso: string): number {
  return new Date(`${iso}T00:00:00Z`).getUTCDay();
}

/** Sunday to Thursday, at least `minAhead` days out. */
export function nextWeekday(minAhead = 2): string {
  for (let i = minAhead; ; i += 1) {
    const date = addDays(dubaiToday(), i);
    if (weekday(date) <= 4) return date;
  }
}

/** Friday or Saturday, at least `minAhead` days out. */
export function nextWeekend(minAhead = 2): string {
  for (let i = minAhead; ; i += 1) {
    const date = addDays(dubaiToday(), i);
    if (weekday(date) >= 5) return date;
  }
}

export const contact = (email: string) => ({
  contact: { name: 'Noor Test', email, phone: '+971501112233' },
  lead: { firstName: 'Noor', lastName: 'Test' },
  otherTravellers: [{ firstName: 'Sara', lastName: 'Test' }],
});
