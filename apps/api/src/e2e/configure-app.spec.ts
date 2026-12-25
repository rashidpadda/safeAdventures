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

  it.each(['/contact', '/payments/webhook/stripe', '/administrator'])(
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

  it.each(['/admin/posts', '/admin/assets-other'])(
    'reads an admin save of up to 1 MB on %s, and no more',
    async (path) => {
      // Past the parser and stopped by the guard, or by there being no such route.
      expect([401, 404]).toContain((await post(path, 900_000)).status);
      expect((await post(path, 1_100_000)).status).toBe(413);
    },
  );

  it.each([
    ['/admin/assets', 4_000_000],
    ['/admin/posts', 900_000],
  ])('reads a large body on %s however the content type is written', async (path, bytes) => {
    const response = await fetch(`${t.base}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'Application/JSON; charset=UTF-8' },
      body: JSON.stringify({ message: 'x'.repeat(bytes) }),
    });

    expect(response.status).toBe(401);
  });

  it('reads a photo upload of several MB, and no more than 5', async () => {
    // Past the parser and stopped by the guard: no one is signed in.
    expect((await post('/admin/assets', 4_000_000)).status).toBe(401);
    expect((await post('/admin/assets', 6_000_000)).status).toBe(413);
  });
});
