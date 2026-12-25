import mongoose, { Connection, Model, Types } from 'mongoose';
import { startMemoryMongo, stopMemoryMongo } from '../../database/memory-mongo';
import { AuditLog, AuditLogSchema } from '../../schemas';
import { AuditRepository, type AuditFilter } from './audit.repository';

jest.setTimeout(120_000);

let connection: Connection;
let logs: Model<AuditLog>;
let repository: AuditRepository;

beforeAll(async () => {
  connection = await mongoose.createConnection(await startMemoryMongo()).asPromise();
  logs = connection.model<AuditLog>(AuditLog.name, AuditLogSchema);
  await logs.init();
  repository = new AuditRepository(logs);
});

afterAll(async () => {
  await connection?.close();
  await stopMemoryMongo();
});

beforeEach(async () => {
  await logs.deleteMany();
});

const entry = {
  actorId: String(new Types.ObjectId()),
  action: 'order.note',
  entityType: 'order' as const,
  entityId: String(new Types.ObjectId()),
  meta: { before: { status: 'paid' }, after: { status: 'cancelled' } },
};

describe('AuditRepository', () => {
  it('stores an entry with its time, in the session given', async () => {
    const session = await connection.startSession();
    await session.withTransaction(async () => {
      await repository.insert(entry, session);
      expect(await logs.countDocuments()).toBe(0); // not visible outside the transaction yet
    });
    await session.endSession();

    expect(await logs.findOne().lean()).toMatchObject({ ...entry, createdAt: expect.any(Date) });
  });

  const newestFirst = { createdAt: -1, _id: -1 } as const;
  const window = { skip: 0, limit: 25 };

  it.each<[string, AuditFilter]>([
    ['everything', {}],
    ['one kind of record', { entityType: 'order' }],
    ['one record’s history', { entityType: 'order', entityId: entry.entityId }],
    ['one person’s actions', { actorId: entry.actorId }],
  ])('reads %s through an index, without sorting in memory', async (_case, filter) => {
    await logs.create(entry);

    const plan = await logs.find(filter).sort(newestFirst).limit(25).explain('queryPlanner');
    const stages = JSON.stringify((plan as any).queryPlanner.winningPlan);

    expect(stages).toContain('IXSCAN');
    expect(stages).not.toMatch(/COLLSCAN|"SORT"/);
  });

  it('gives one page of the matching entries, newest first, and how many match', async () => {
    for (const [at, action] of ['order.note', 'order.cancel', 'order.refund'].entries()) {
      await logs.create({ ...entry, action, createdAt: new Date(2027, 0, at + 1) });
    }
    await logs.create({ ...entry, entityType: 'product', action: 'product.update' });

    const found = await repository.list({ entityType: 'order' }, newestFirst, {
      skip: 1,
      limit: 1,
    });

    expect(found.total).toBe(3);
    expect(found.rows.map((row) => row.action)).toEqual(['order.cancel']);
  });

  it('finds entries by part of the action, taken literally', async () => {
    await logs.create([entry, { ...entry, action: 'product.update' }]);

    const found = await repository.list({ q: 'UPDATE' }, newestFirst, window);

    expect(found.rows.map((row) => row.action)).toEqual(['product.update']);
    expect((await repository.list({ q: '.*' }, newestFirst, window)).total).toBe(0);
  });
});
