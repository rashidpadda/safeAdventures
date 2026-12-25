/** B8: who is signed in to the admin, and what they may do. */
import { getModelToken } from '@nestjs/mongoose';
import { meSchema, permissionsFor, STAFF_ROLES } from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { User } from '../schemas';
import { ADMIN, Client, TestApp, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let users: Model<User>;
let admin: Client;

beforeAll(async () => {
  t = await startApp();
  users = t.app.get(getModelToken(User.name));
  admin = new Client(t.base);
  await admin.post('/auth/login', ADMIN);
});

afterAll(async () => {
  await t?.close();
});

describe('GET /admin/me', () => {
  it.each(STAFF_ROLES)('answers %s with that role and its permissions', async (staffRole) => {
    await users.updateOne({ email: ADMIN.email }, { staffRole });

    const reply = await admin.get('/admin/me');

    expect(reply.status).toBe(200);
    expect(meSchema.parse(reply.body)).toMatchObject({
      email: ADMIN.email,
      staffRole,
      permissions: permissionsFor(staffRole),
    });
  });

  it('answers 401 signed out and 403 to a customer', async () => {
    const customer = new Client(t.base);
    await customer.post('/auth/register', {
      email: 'me.customer@example.test',
      password: 'Sturdy!Pass2027',
      name: 'Test Customer',
    });

    expect((await new Client(t.base).get('/admin/me')).status).toBe(401);
    expect((await customer.get('/admin/me')).status).toBe(403);
  });
});
