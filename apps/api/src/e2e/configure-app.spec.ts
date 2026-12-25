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

  it('reads a JSON body large enough for a photo upload', async () => {
    const response = await fetch(`${t.base}/contact`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: 'x'.repeat(1_000_000) }),
    });

    // Refused for what it says, not for its size.
    expect(response.status).toBe(400);
  });
});
