import mongoose, { Connection, Model, Types } from 'mongoose';
import { startMemoryMongo, stopMemoryMongo } from '../../database/memory-mongo';
import { AuditLog, AuditLogSchema } from '../../schemas';
import { AuditRepository } from './audit.repository';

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

  it.each<[string, Record<string, unknown>]>([
    ['the newest entries', {}],
    ['one record’s history', { entityType: 'order', entityId: entry.entityId }],
    ['one person’s actions', { actorId: entry.actorId }],
  ])('reads %s through an index, without sorting in memory', async (_case, filter) => {
    await logs.create(entry);

    const plan = await logs
      .find(filter)
      .sort(Object.keys(filter).length ? { createdAt: -1 } : { createdAt: -1, _id: -1 })
      .explain('queryPlanner');
    const stages = JSON.stringify((plan as any).queryPlanner.winningPlan);

    expect(stages).toContain('IXSCAN');
    expect(stages).not.toMatch(/COLLSCAN|"SORT"/);
  });
});
