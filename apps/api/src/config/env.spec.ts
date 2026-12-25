import { validateEnv } from './env';

describe('PROXY_SHARED_SECRET', () => {
  const secretOf = (value?: string) =>
    validateEnv({ PROXY_SHARED_SECRET: value }).PROXY_SHARED_SECRET;

  it('is optional: unset and empty both mean no trusted proxy', () => {
    expect([secretOf(), secretOf('')]).toEqual(['', '']);
  });

  it('accepts a secret of 16 characters or more', () => {
    expect(secretOf('0123456789abcdef')).toBe('0123456789abcdef');
  });

  it('refuses a secret short enough to guess', () => {
    expect(() => secretOf('short')).toThrow();
  });
});
