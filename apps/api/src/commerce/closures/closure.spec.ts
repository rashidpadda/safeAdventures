/** B49c (ADR 12): which days are closed to a tour. */
import mongoose, { type Connection, type Model } from 'mongoose';
import { startMemoryMongo, stopMemoryMongo } from '../../database/memory-mongo';
import { Closure, ClosureSchema } from '../../schemas';
import { ClosureRepository } from './closure.repository';

jest.setTimeout(120_000);

const TOUR = 'tour-1';
const OTHER = 'tour-2';
const [MON, TUE, WED] = ['2027-03-01', '2027-03-02', '2027-03-03'];
const RANGE = { from: MON, to: WED };

let connection: Connection;
let closures: Model<Closure>;
let repository: ClosureRepository;

beforeAll(async () => {
  connection = await mongoose.createConnection(await startMemoryMongo()).asPromise();
  closures = connection.model<Closure>(Closure.name, ClosureSchema);
  await closures.init();
  repository = new ClosureRepository(closures);
}, 120_000);

afterAll(async () => {
  await connection?.close();
  await stopMemoryMongo();
});

beforeEach(async () => {
  await closures.deleteMany();
});

const reasonsFor = async (tour: string) =>
  [...(await repository.closedDates(tour, RANGE))].sort().map(([date, at]) => [date, at.reason]);
const write = async (work: (session: mongoose.ClientSession) => Promise<void>) => {
  await connection.transaction((session) => work(session));
};

describe('closure records', () => {
  it('close one tour’s days, and every tour’s days', async () => {
    await write((session) =>
      repository.set([{ productId: TOUR, date: MON, isClosed: true, reason: 'Repairs' }], session),
    );
    await write((session) => repository.closeAllTours([TUE], 'Eid', session));

    expect(await reasonsFor(TOUR)).toEqual([
      [MON, 'Repairs'],
      [TUE, 'Eid'],
    ]);
    expect(await reasonsFor(OTHER)).toEqual([[TUE, 'Eid']]);
    expect(await repository.closureOn(OTHER, TUE)).toEqual({ reason: 'Eid' });
    expect(await repository.closureOn(OTHER, MON)).toBeNull();
  });

  it('let a tour’s own record win over the all-tours one', async () => {
    await write((session) => repository.closeAllTours([MON], 'Eid', session));

    await write((session) =>
      repository.set([{ productId: TOUR, date: MON, isClosed: false }], session),
    );

    expect(await reasonsFor(TOUR)).toEqual([]);
    expect(await reasonsFor(OTHER)).toEqual([[MON, 'Eid']]);
  });

  it('closing every tour overrides a tour opened earlier', async () => {
    await write((session) =>
      repository.set([{ productId: TOUR, date: MON, isClosed: false }], session),
    );

    await write((session) => repository.closeAllTours([MON], 'Storm', session));

    expect(await reasonsFor(TOUR)).toEqual([[MON, 'Storm']]);
  });

  it('keep, replace or clear the reason, one record for a tour and date', async () => {
    const set = (change: { isClosed: boolean; reason?: string | null }) =>
      write((session) => repository.set([{ productId: TOUR, date: MON, ...change }], session));
    await set({ isClosed: true, reason: 'First' });

    await set({ isClosed: true });
    const kept = await reasonsFor(TOUR);
    await set({ isClosed: true, reason: null });

    expect(kept).toEqual([[MON, 'First']]);
    expect(await reasonsFor(TOUR)).toEqual([[MON, undefined]]);
    expect(await closures.countDocuments()).toBe(1);
  });
});
