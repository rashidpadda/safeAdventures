/** B9c: guessing passwords and mailing reset links are limited far below ordinary browsing. */
import { Client, TestApp, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;

beforeAll(async () => {
  // The production figure, from which the strict limits are taken.
  t = await startApp({ THROTTLE_LIMIT: '180' });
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

  it('leaves other routes on the ordinary limit', async () => {
    expect((await post('/newsletter', {}, 12)).filter((status) => status === 429)).toEqual([]);
  });
});
