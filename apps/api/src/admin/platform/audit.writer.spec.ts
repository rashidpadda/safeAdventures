import mongoose, { Connection, Model, Types } from 'mongoose';
import { startMemoryMongo, stopMemoryMongo } from '../../database/memory-mongo';
import { AuditLog, AuditLogSchema } from '../../schemas';
import { AuditRepository } from './audit.repository';
import { AuditWriter } from './audit.writer';
import { TransactionRunner } from './transaction-runner';

jest.setTimeout(120_000);

let connection: Connection;
let logs: Model<AuditLog>;
let writer: AuditWriter;
let transactions: TransactionRunner;

beforeAll(async () => {
  connection = await mongoose.createConnection(await startMemoryMongo()).asPromise();
  logs = connection.model<AuditLog>(AuditLog.name, AuditLogSchema);
  await logs.init();
  writer = new AuditWriter(new AuditRepository(logs));
  transactions = new TransactionRunner(connection);
});

afterAll(async () => {
  await connection?.close();
  await stopMemoryMongo();
});

beforeEach(async () => {
  await logs.deleteMany();
});

const change = {
  actorId: String(new Types.ObjectId()),
  action: 'product.update',
  entity: 'product' as const,
  entityId: String(new Types.ObjectId()),
  details: { before: { title: 'Old' }, after: { title: 'New' } },
};

describe('AuditWriter', () => {
  it('records who did what to which record, with the details', async () => {
    await transactions.run((session) => writer.record(change, session));

    expect(await logs.findOne().lean()).toMatchObject({
      actorId: change.actorId,
      action: 'product.update',
      entityType: 'product',
      entityId: change.entityId,
      meta: change.details,
    });
  });

  it('leaves no entry when the change is rolled back', async () => {
    await expect(
      transactions.run(async (session) => {
        await writer.record(change, session);
        throw new Error('the change was refused');
      }),
    ).rejects.toThrow('refused');

    expect(await logs.countDocuments()).toBe(0);
  });
});
