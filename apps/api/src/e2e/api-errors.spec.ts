/** B3c: the error filter on the real app. D6: a lost race for an email leaks nothing. */
import { Logger } from '@nestjs/common';
import { Client, TestApp, nextWeekday, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;

beforeAll(async () => {
  t = await startApp();
});

afterAll(async () => {
  await t?.close();
});

afterEach(() => jest.restoreAllMocks());

/** Everything written through Nest's logger, which is where errors and their messages go. */
function captureLogs() {
  const written: unknown[] = [];
  for (const level of ['log', 'warn', 'error'] as const) {
    jest.spyOn(Logger.prototype, level).mockImplementation((...args: unknown[]) => {
      written.push(...args);
    });
  }
  return () => written.map(String).join('\n');
}

describe('error answers on the real app', () => {
  it('D6 parallel registers of one email: one 201, the rest EMAIL_IN_USE, no email in the log', async () => {
    const logged = captureLogs();
    const email = 'race.guest@example.test';
    const account = { email, password: 'Sturdy!Pass2027', name: 'Race Guest' };

    const replies = await Promise.all(
      Array.from({ length: 6 }, () => new Client(t.base).post('/auth/register', account)),
    );

    const statuses = replies.map((reply) => reply.status).sort();
    expect(statuses).toEqual([201, 409, 409, 409, 409, 409]);
    expect(logged()).not.toContain(email);
    for (const reply of replies.filter((item) => item.status === 409)) {
      expect(reply.body).toMatchObject({ code: 'EMAIL_IN_USE', message: 'EMAIL_IN_USE' });
      expect(JSON.stringify(reply.body)).not.toContain(email);
    }
  });

  it('adds only statusCode and code to the unavailable body the storefront reads', async () => {
    const browser = new Client(t.base);
    const product = (await browser.get('/catalog/products/buggy-1000cc-two-seat')).body;

    const refused = await browser.post('/cart/items', {
      productId: product.id,
      variantId: product.variants[0].id,
      date: nextWeekday(4),
      slot: '03:00',
      pax: { adult: 2, child: 0, infant: 0 },
      addons: [],
    });

    expect(refused.status).toBe(409);
    expect(refused.body).toEqual({
      statusCode: 409,
      code: 'UNAVAILABLE',
      message: 'UNAVAILABLE',
      errors: [],
      availability: { remaining: 0, bookable: false, reason: 'SOLD_OUT' },
    });
  });
});

describe('an id that is not one', () => {
  it.each(['not-an-id', '123'])('answers 404 for the availability of "%s"', async (id) => {
    const reply = await new Client(t.base).get(`/catalog/products/${id}/availability`);

    expect(reply.status).toBe(404);
    expect(reply.body.code).toBe('NOT_FOUND');
  });
});
