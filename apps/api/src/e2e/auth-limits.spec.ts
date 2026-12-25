/** B9c: guessing passwords and mailing reset links are limited far below ordinary browsing. */
import { ADMIN, Client, TestApp, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;

beforeAll(async () => {
  // The production figure, from which the strict limits are taken. No proxy secret: every caller
  // looks like one visitor, as behind a proxy that was never given it.
  t = await startApp({ THROTTLE_LIMIT: '180', PROXY_SHARED_SECRET: '' });
});

afterAll(async () => {
  await t?.close();
});

/** Statuses of `count` identical posts from one address. */
async function post(path: string, body: object, count: number) {
  const seen: number[] = [];
  for (let sent = 0; sent < count; sent += 1) {
    seen.push((await new Client(t.base).post(path, body)).status);
  }
  return seen;
}

describe('strict limits', () => {
  it('allows 10 sign-ins a minute, then answers 429', async () => {
    const guess = { email: 'nobody@example.test', password: 'Wrong!Pass2027' };

    expect(await post('/auth/login', guess, 11)).toEqual([...Array(10).fill(401), 429]);
  });

  it('allows 5 reset links a minute, then answers 429', async () => {
    const ask = { email: 'nobody@example.test' };

    expect(await post('/auth/forgot', ask, 6)).toEqual([...Array(5).fill(201), 429]);
  });

  it('counts each email on its own, so one account cannot lock out the others', async () => {
    const guess = { email: 'target@example.test', password: 'Wrong!Pass2027' };
    expect((await post('/auth/login', guess, 11)).at(-1)).toBe(429);

    expect((await new Client(t.base).post('/auth/login', ADMIN)).status).toBe(201);
  });

  it('counts an email however its letters are written', async () => {
    const guess = { email: 'Mixed.Case@Example.test', password: 'Wrong!Pass2027' };
    await post('/auth/login', guess, 10);

    const lower = { ...guess, email: 'mixed.case@example.test' };

    expect(await post('/auth/login', lower, 1)).toEqual([429]);
  });

  it('says when to try again', async () => {
    const guess = { email: 'patient@example.test', password: 'Wrong!Pass2027' };
    await post('/auth/login', guess, 10);

    const refused = await new Client(t.base).post('/auth/login', guess);

    expect(Number(refused.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  it('leaves other routes on the ordinary limit', async () => {
    expect((await post('/newsletter', {}, 12)).filter((status) => status === 429)).toEqual([]);
  });
});
