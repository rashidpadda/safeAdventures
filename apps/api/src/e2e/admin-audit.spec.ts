/** B12: the audit log, as its screen reads it. */
import { getModelToken } from '@nestjs/mongoose';
import { auditListSchema } from '@safeadventures/shared';
import { Types, type Model } from 'mongoose';
import { AuditLog, User } from '../schemas';
import { ADMIN, Client, TestApp, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let owner: Client;
let ownerId: string;
let users: Model<User>;
const gone = String(new Types.ObjectId());

beforeAll(async () => {
  t = await startApp();
  owner = new Client(t.base);
  await owner.post('/auth/login', ADMIN);
  users = t.app.get(getModelToken(User.name));
  ownerId = String((await users.findOne({ email: ADMIN.email }).lean())?._id);
  const logs: Model<AuditLog> = t.app.get(getModelToken(AuditLog.name));
  const entry = (day: number, fields: Partial<AuditLog>) => ({
    actorId: ownerId,
    action: 'order.note',
    entityType: 'order',
    entityId: 'o1',
    createdAt: new Date(Date.UTC(2027, 0, day)),
    ...fields,
  });
  await logs.create([
    entry(1, {}),
    entry(2, { action: 'product.update', entityType: 'product', entityId: 'p1' }),
    entry(3, { actorId: gone, meta: { before: 'paid', after: 'cancelled' } }),
  ]);
});

afterAll(async () => {
  await t?.close();
});

async function listed(query = '') {
  const reply = await owner.get(`/admin/audit${query}`);
  expect(reply.status).toBe(200);
  return auditListSchema.parse(reply.body);
}

describe('GET /admin/audit', () => {
  it('lists entries newest first, with who did each', async () => {
    const page = await listed();

    expect(page).toMatchObject({ total: 3, page: 1, pageSize: 25 });
    expect(page.items.map((item) => item.action)).toEqual([
      'order.note',
      'product.update',
      'order.note',
    ]);
    expect(page.items[0]).toMatchObject({
      actorName: 'Unknown',
      createdAt: '2027-01-03T00:00:00.000Z',
      details: { before: 'paid', after: 'cancelled' },
    });
    expect(page.items[2]).toMatchObject({ actorName: 'safeAdventures admin' });
    expect(page.items[2]).not.toHaveProperty('details');
  });

  it.each([
    ['?entity=product', 1],
    [`?actorId=${gone}`, 1],
    ['?q=note', 2],
    ['?pageSize=2&page=2', 1],
    ['?page=9', 0],
    ['?sort=createdAt', 3],
  ])('answers %s', async (query, count) => {
    expect((await listed(query)).items).toHaveLength(count);
  });

  it.each([
    '?pageSize=101',
    '?page=1001',
    '?entity=guest',
    '?actorId=someone',
    '?sort=action',
    '?extra=1',
  ])('refuses %s with 400', async (query) => {
    const reply = await owner.get(`/admin/audit${query}`);

    expect(reply.status).toBe(400);
    expect(reply.body.code).toBe('VALIDATION_FAILED');
  });

  it.each<[string, Record<string, unknown>]>([
    ['an unknown kind of record', { entityType: 'spaceship' }],
    ['no time', { entityType: 'order', createdAt: null }],
    ['a number where the action belongs', { entityType: 'order', action: 7 }],
  ])('leaves out a row with %s and still lists the rest', async (_case, fields) => {
    const logs: Model<AuditLog> = t.app.get(getModelToken(AuditLog.name));
    // Past the schema, as an old or hand-edited record would be.
    const { insertedId } = await logs.collection.insertOne({
      actorId: ownerId,
      action: 'order.note',
      entityId: 'odd',
      createdAt: new Date(Date.UTC(2027, 1, 1)),
      ...fields,
    });

    const page = await listed();

    expect(page.items.map((item) => item.entityId).sort()).toEqual(['o1', 'o1', 'p1']);
    await logs.deleteOne({ _id: insertedId });
  });

  it('is for owners only', async () => {
    await users.updateOne({ email: ADMIN.email }, { staffRole: 'admin' });

    expect((await owner.get('/admin/audit')).status).toBe(403);
    expect((await new Client(t.base).get('/admin/audit')).status).toBe(401);
  });
});
