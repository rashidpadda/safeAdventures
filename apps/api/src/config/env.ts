import { z } from 'zod';

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_PORT: z.coerce.number().default(4000),
    MONGO_URI: z.string().default('mongodb://127.0.0.1:27017/safeadventures?replicaSet=rs0'),
    MONGO_MEMORY: z.enum(['true', 'false']).default('true'),
    REDIS_ENABLED: z.enum(['true', 'false']).default('false'),
    REDIS_URL: z.string().default('redis://127.0.0.1:6379'),
    WEB_ORIGIN: z.string().default('http://localhost:3000'),
    JWT_ACCESS_SECRET: z.string().min(16).default('dev-access-secret-change-me'),
    JWT_REFRESH_SECRET: z.string().min(16).default('dev-refresh-secret-change-me'),
    JWT_ACCESS_TTL: z.string().default('15m'),
    JWT_REFRESH_TTL: z.string().default('30d'),
    STRIPE_SECRET_KEY: z.string().default(''),
    STRIPE_WEBHOOK_SECRET: z.string().default(''),
    PAYMENT_PROVIDER: z.enum(['auto', 'stripe', 'pay_on_arrival', 'dev', 'telr']).default('auto'),
    SMTP_HOST: z.string().default('127.0.0.1'),
    SMTP_PORT: z.coerce.number().default(1025),
    EMAIL_FROM: z.string().default('safeAdventures <bookings@safeadventures.test>'),
    SEED_ON_BOOT: z.enum(['true', 'false']).default('true'),
    THROTTLE_LIMIT: z.coerce.number().int().positive().default(180),
    /** How many days ahead, today included, every departure can be booked. */
    BOOKING_HORIZON_DAYS: z.coerce.number().int().positive().max(365).default(60),
    /** Shared with the web proxy, which alone may name the visitor a request is for. */
    PROXY_SHARED_SECRET: z.union([z.literal(''), z.string().min(16)]).default(''),
    /** Keys customer ids. Changing it re-keys every customer, so set it once. */
    CUSTOMER_ID_SECRET: z.string().min(16).default('dev-customer-id-secret'),
    ADMIN_EMAIL: z.string().email().default('admin@safeadventures.test'),
    ADMIN_PASSWORD: z.string().min(8).default('SafeAdmin!2026'),
  })
  .superRefine((value, ctx) => {
    if (value.NODE_ENV !== 'production') return;
    if (value.MONGO_MEMORY === 'true') {
      ctx.addIssue({ code: 'custom', message: 'MONGO_MEMORY must be false in production' });
    }
    if (value.JWT_ACCESS_SECRET.startsWith('dev-') || value.JWT_REFRESH_SECRET.startsWith('dev-')) {
      ctx.addIssue({
        code: 'custom',
        message: 'Replace development JWT secrets before production',
      });
    }
    if (value.CUSTOMER_ID_SECRET.startsWith('dev-')) {
      ctx.addIssue({ code: 'custom', message: 'Set CUSTOMER_ID_SECRET before production' });
    }
    if (value.ADMIN_PASSWORD === 'SafeAdmin!2026') {
      ctx.addIssue({ code: 'custom', message: 'Replace ADMIN_PASSWORD before production' });
    }
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  return envSchema.parse(config);
}
