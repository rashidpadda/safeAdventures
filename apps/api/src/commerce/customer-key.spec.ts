import { customerIdSchema } from '@safeadventures/shared';
import { validateEnv } from '../config/env';
import { customerKey } from './customer-key';

const SECRET = 'customer-id-secret-for-specs';

describe('customerKey', () => {
  it('is the id shape of the customers contract, and holds no part of the address', () => {
    const key = customerKey('guest@example.test', SECRET);

    expect(customerIdSchema.safeParse(key).success).toBe(true);
    expect(key).not.toContain('guest');
  });

  it('is the same for one address however it is written', () => {
    expect(customerKey('  Guest@Example.TEST ', SECRET)).toBe(
      customerKey('guest@example.test', SECRET),
    );
  });

  it('differs between addresses and between secrets', () => {
    const key = customerKey('guest@example.test', SECRET);

    expect(customerKey('other@example.test', SECRET)).not.toBe(key);
    expect(customerKey('guest@example.test', 'another-secret-entirely')).not.toBe(key);
  });
});

describe('CUSTOMER_ID_SECRET', () => {
  const production = {
    NODE_ENV: 'production',
    MONGO_MEMORY: 'false',
    JWT_ACCESS_SECRET: 'a-real-access-secret',
    JWT_REFRESH_SECRET: 'a-real-refresh-secret',
    ADMIN_PASSWORD: 'a-real-password',
  };

  it('has a development value', () => {
    expect(validateEnv({}).CUSTOMER_ID_SECRET.length).toBeGreaterThanOrEqual(16);
  });

  it('must be set in production, where a known secret would let ids be guessed', () => {
    expect(() => validateEnv(production)).toThrow('CUSTOMER_ID_SECRET');
    expect(() => validateEnv({ ...production, CUSTOMER_ID_SECRET: SECRET })).not.toThrow();
  });
});
