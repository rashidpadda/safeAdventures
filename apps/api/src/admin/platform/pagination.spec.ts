import { listQuerySchema } from '@safeadventures/shared';
import mongoose, { Connection, Model } from 'mongoose';
import { startMemoryMongo, stopMemoryMongo } from '../../database/memory-mongo';
import { containing, pageOf, pageWindow, sortBy, startingWith } from './pagination';

jest.setTimeout(120_000);

const query = (input: object = {}) => listQuerySchema.parse(input);

describe('page window', () => {
  it('skips the pages before the one asked for', () => {
    expect(pageWindow(query())).toEqual({ skip: 0, limit: 25 });
    expect(pageWindow(query({ page: 3, pageSize: 10 }))).toEqual({ skip: 20, limit: 10 });
  });

  it('wraps items with the figures the screens page by', () => {
    expect(pageOf(['a'], 31, query({ page: 4, pageSize: 10 }))).toEqual({
      items: ['a'],
      total: 31,
      page: 4,
      pageSize: 10,
    });
  });
});

describe('sorting', () => {
  const sortable = { bookedAt: 'createdAt', total: 'totals.totalMinor' };

  it('maps the contract’s name to the stored one and ends with _id, the same way round', () => {
    expect(sortBy('total', sortable, '-bookedAt')).toEqual({ 'totals.totalMinor': 1, _id: 1 });
    expect(sortBy('-total', sortable, '-bookedAt')).toEqual({ 'totals.totalMinor': -1, _id: -1 });
    expect(sortBy(undefined, sortable, '-bookedAt')).toEqual({ createdAt: -1, _id: -1 });
  });

  it.each(['password', '-constructor', 'createdAt'])('refuses to sort by %s', (field) => {
    expect(() => sortBy(field, sortable, '-bookedAt')).toThrow('VALIDATION_FAILED');
  });
});

describe('search', () => {
  let connection: Connection;
  let notes: Model<{ text: string }>;

  beforeAll(async () => {
    connection = await mongoose.createConnection(await startMemoryMongo()).asPromise();
    notes = connection.model<{ text: string }>('Note', new mongoose.Schema({ text: String }));
    await notes.create(['SA-10001', 'SA-20002', 'a.*(b', 'xSA-1'].map((text) => ({ text })));
  });

  afterAll(async () => {
    await connection?.close();
    await stopMemoryMongo();
  });

  const found = async (pattern: RegExp) =>
    (await notes.find({ text: pattern }).lean()).map((note) => note.text).sort();

  it('takes what was typed literally, whatever it means to a regular expression', async () => {
    expect(await found(containing('.*('))).toEqual(['a.*(b']);
    expect(await found(containing('sa-1'))).toEqual(['SA-10001', 'xSA-1']);
  });

  it('can be anchored at the start', async () => {
    expect(await found(startingWith('SA-1'))).toEqual(['SA-10001']);
  });
});

describe('the last page that can be asked for', () => {
  it('is 1000, so no request skips without bound', () => {
    expect(listQuerySchema.safeParse({ page: 1000 }).success).toBe(true);
    expect(listQuerySchema.safeParse({ page: 1001 }).success).toBe(false);
  });
});
