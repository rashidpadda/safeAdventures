/** B6a: a switched-off account can neither sign in nor keep its session alive. */
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { User } from '../schemas';
import { ADMIN, Client, TestApp, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let users: Model<User>;

beforeAll(async () => {
  t = await startApp();
  users = t.app.get(getModelToken(User.name));
});

afterAll(async () => {
  await t?.close();
});

const setActive = (isActive: boolean) => users.updateOne({ email: ADMIN.email }, { isActive });

afterEach(() => setActive(true));

describe('a switched-off account', () => {
  it('cannot sign in, and is told no more than for a wrong password', async () => {
    await setActive(false);

    const reply = await new Client(t.base).post('/auth/login', ADMIN);

    expect(reply.status).toBe(401);
    expect(reply.body.code).toBe('INVALID_LOGIN');
    expect(reply.headers.getSetCookie()).toEqual([]);
  });

  it('cannot refresh a session it already had', async () => {
    const browser = new Client(t.base);
    expect((await browser.post('/auth/login', ADMIN)).status).toBe(201);
    await setActive(false);

    expect((await browser.post('/auth/refresh')).status).toBe(401);
  });

  it.each(['/me', '/me/wishlist'])(
    'is signed out on %s at once, while its access cookie still lasts',
    async (path) => {
      const browser = new Client(t.base);
      await browser.post('/auth/login', ADMIN);
      expect((await browser.get(path)).status).toBe(200);
      await setActive(false);

      // The web renews a session when /me says 401; a 200 here would send it round in circles.
      expect((await browser.get(path)).status).toBe(401);
    },
  );

  it('counts an account stored before the field existed as active', async () => {
    await users.collection.updateOne({ email: ADMIN.email }, { $unset: { isActive: 1 } });

    expect((await new Client(t.base).post('/auth/login', ADMIN)).status).toBe(201);
  });
});
