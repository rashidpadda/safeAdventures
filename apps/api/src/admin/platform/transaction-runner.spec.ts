import mongoose, { Connection, Model } from 'mongoose';
import { startMemoryMongo, stopMemoryMongo } from '../../database/memory-mongo';
import { TransactionRunner } from './transaction-runner';

jest.setTimeout(120_000);

let connection: Connection;
let notes: Model<{ text: string }>;
let runner: TransactionRunner;

beforeAll(async () => {
  connection = await mongoose.createConnection(await startMemoryMongo()).asPromise();
  notes = connection.model<{ text: string }>('Note', new mongoose.Schema({ text: String }));
  await notes.init();
  runner = new TransactionRunner(connection);
});

afterAll(async () => {
  await connection?.close();
  await stopMemoryMongo();
});

beforeEach(async () => {
  await notes.deleteMany();
});

describe('TransactionRunner', () => {
  it('commits what the work wrote and hands back what it returned', async () => {
    const result = await runner.run(async (session) => {
      await notes.create([{ text: 'kept' }], { session });
      return 'done';
    });

    expect(result).toBe('done');
    expect(await notes.countDocuments()).toBe(1);
  });

  it('keeps nothing when the work throws, and passes the error on', async () => {
    const refusal = new Error('refused');

    await expect(
      runner.run(async (session) => {
        await notes.create([{ text: 'lost' }], { session });
        throw refusal;
      }),
    ).rejects.toBe(refusal);

    expect(await notes.countDocuments()).toBe(0);
  });

  it('returns normally when the work abandons the transaction itself', async () => {
    const result = await runner.run(async (session) => {
      await notes.create([{ text: 'dropped' }], { session });
      await session.abortTransaction();
      return 'abandoned';
    });

    expect(result).toBe('abandoned');
    expect(await notes.countDocuments()).toBe(0);
  });

  it('runs the work again after a transient failure, keeping one attempt', async () => {
    let attempts = 0;

    await runner.run(async (session) => {
      attempts += 1;
      await notes.create([{ text: `attempt ${attempts}` }], { session });
      if (attempts === 1) {
        const error = new mongoose.mongo.MongoServerError({ message: 'write conflict' });
        error.addErrorLabel('TransientTransactionError');
        throw error;
      }
    });

    expect((await notes.find().lean()).map((note) => note.text)).toEqual(['attempt 2']);
  });

  it('ends its session, whether the work succeeds or fails', async () => {
    const sessions: mongoose.ClientSession[] = [];
    await runner.run(async (session) => sessions.push(session));
    await runner
      .run(async (session) => {
        sessions.push(session);
        throw new Error('no');
      })
      .catch(() => undefined);

    expect(sessions.map((session) => session.hasEnded)).toEqual([true, true]);
  });
});
