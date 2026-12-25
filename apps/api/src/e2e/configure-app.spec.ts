/** B4: the test app is set up as the real one is, so a spec sees what a browser would. */
import { TestApp, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;

beforeAll(async () => {
  t = await startApp();
});

afterAll(async () => {
  await t?.close();
});

describe('app setup', () => {
  it('sends the security headers', async () => {
    const response = await fetch(`${t.base}/health`);

    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('strict-transport-security')).not.toBeNull();
  });

  it('allows the web origin with credentials', async () => {
    const response = await fetch(`${t.base}/health`, {
      headers: { origin: 'http://localhost:3000' },
    });

    expect(response.headers.get('access-control-allow-origin')).toBe('http://localhost:3000');
    expect(response.headers.get('access-control-allow-credentials')).toBe('true');
  });

  const post = (path: string, bytes: number) =>
    fetch(`${t.base}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'x'.repeat(bytes) }),
    });

  it.each(['/contact', '/payments/webhook/stripe', '/admin/assets-other'])(
    'refuses more than 100 kB on %s, in the one error shape',
    async (path) => {
      const response = await post(path, 110_000);

      expect(response.status).toBe(413);
      expect(await response.json()).toMatchObject({ statusCode: 413, code: 'PAYLOAD_TOO_LARGE' });
    },
  );

  it('reads an ordinary body under the limit', async () => {
    // Refused for what it says, not for its size.
    expect((await post('/contact', 90_000)).status).toBe(400);
  });

  it('reads a photo upload of several MB, and no more than 5', async () => {
    // Past the parser and stopped by the guard: no one is signed in.
    expect((await post('/admin/assets', 4_000_000)).status).toBe(401);
    expect((await post('/admin/assets', 6_000_000)).status).toBe(413);
  });
});
