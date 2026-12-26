/** B7a: a staff member deleting their account gives up the role; the last owner cannot. */
import { getModelToken } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import type { Model } from 'mongoose';
import { AuditLog, User } from '../schemas';
import { ADMIN, Client, TestApp, startApp } from './harness';

jest.setTimeout(120_000);

const PASSWORD = 'Sturdy!Pass2027';

let t: TestApp;
let users: Model<User>;

beforeAll(async () => {
  t = await startApp();
  users = t.app.get(getModelToken(User.name));
});

afterAll(async () => {
  await t?.close();
});

beforeEach(async () => {
  await users.deleteMany({ email: { $ne: ADMIN.email } });
  await users.updateOne({ email: ADMIN.email }, { isActive: true, $unset: { staffRole: 1 } });
});

async function signIn(email: string, password: string) {
  const browser = new Client(t.base);
  expect((await browser.post('/auth/login', { email, password })).status).toBe(201);
  return browser;
}

/** The seeded owner, who has no stored staff role, signed in. */
const seededOwner = () => signIn(ADMIN.email, ADMIN.password);

async function account(fields: Partial<User>) {
  const email = `${fields.staffRole ?? fields.role}-${Math.random().toString(36).slice(2)}@example.test`;
  const user = await users.create({
    email,
    name: 'Test Person',
    passwordHash: await bcrypt.hash(PASSWORD, 4),
    role: 'admin',
    ...fields,
  });
  return { id: user.id as string, email, browser: () => signIn(email, PASSWORD) };
}

const activeOwners = () =>
  users.countDocuments({ role: 'admin', isActive: true, staffRole: { $in: ['owner', null] } });

describe('deleting a staff account', () => {
  it('is refused for the only active owner, changing nothing', async () => {
    await account({ staffRole: 'owner', isActive: false });
    await account({ staffRole: 'admin' });
    const owner = await seededOwner();

    const reply = await owner.delete('/me');

    expect(reply.status).toBe(409);
    expect(reply.body.code).toBe('LAST_OWNER');
    expect(await users.exists({ email: ADMIN.email, role: 'admin', isActive: true })).toBeTruthy();
    expect((await owner.get('/admin/me')).status).toBe(200);
  });

  it.each(['owner', 'finance'] as const)('takes the role away from a %s', async (staffRole) => {
    const member = await account({ staffRole, resetTokenHash: 'pending' });
    const browser = await member.browser();

    expect((await browser.delete('/me')).status).toBe(200);

    const stored = await users.findById(member.id).lean();
    expect(stored).toMatchObject({
      role: 'customer',
      isActive: false,
      name: 'Deleted guest',
      resetTokenHash: null,
    });
    expect(stored?.staffRole).toBeUndefined();
    expect((await browser.get('/admin/me')).status).toBe(401);
  });

  it('leaves one owner when the last two delete at once', async () => {
    const second = await account({ staffRole: 'owner' });
    const browsers = [await seededOwner(), await second.browser()];

    const replies = await Promise.all(browsers.map((browser) => browser.delete('/me')));

    expect(replies.map((reply) => reply.status).sort()).toEqual([200, 409]);
    expect(await activeOwners()).toBe(1);
  });

  const deletions = (entityId: string) =>
    t.app
      .get<Model<AuditLog>>(getModelToken(AuditLog.name))
      .find({ action: 'team.delete', entityId })
      .lean();

  it('records who left and the role given up, and nothing for a customer', async () => {
    const member = await account({ staffRole: 'finance' });
    const customer = await account({ role: 'customer' });

    await (await member.browser()).delete('/me');
    await (await customer.browser()).delete('/me');

    expect(await deletions(member.id)).toMatchObject([
      { actorId: member.id, entityType: 'user', meta: { staffRole: 'finance' } },
    ]);
    expect(await deletions(customer.id)).toEqual([]);
  });

  it('deletes a customer as before', async () => {
    const customer = await account({ role: 'customer' });

    expect((await (await customer.browser()).delete('/me')).status).toBe(200);

    expect(await users.findById(customer.id).lean()).toMatchObject({
      role: 'customer',
      isActive: true,
      name: 'Deleted guest',
    });
  });
});
