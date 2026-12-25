import mongoose, { Connection, Model, Types } from 'mongoose';
import { startMemoryMongo, stopMemoryMongo } from '../database/memory-mongo';
import { Order, OrderSchema, Payment, PaymentSchema } from '../schemas';
import { customerKey } from './customer-key';
import { OrderBackfillRepository } from './order-backfill.repository';
import { OrderBackfillService } from './order-backfill.service';

jest.setTimeout(120_000);

const SECRET = 'customer-id-secret-for-specs';

let connection: Connection;
let orders: Model<Order>;
let payments: Model<Payment>;
let service: OrderBackfillService;
const ledgerRun = jest.fn<Promise<number>, []>();

beforeAll(async () => {
  connection = await mongoose.createConnection(await startMemoryMongo()).asPromise();
  orders = connection.model<Order>(Order.name, OrderSchema);
  payments = connection.model<Payment>(Payment.name, PaymentSchema);
  await orders.init();
  service = new OrderBackfillService(
    new OrderBackfillRepository(orders, payments),
    { getOrThrow: () => SECRET } as never,
    { run: ledgerRun } as never,
  );
});

afterAll(async () => {
  await connection?.close();
  await stopMemoryMongo();
});

beforeEach(async () => {
  ledgerRun.mockReset().mockResolvedValue(0);
  await Promise.all([orders.deleteMany(), payments.deleteMany()]);
});

interface OldOrder {
  email?: string;
  notes?: { text: string; author: string }[];
  payment?: { status: string; amountMinor: number };
  fields?: Record<string, unknown>;
}

/** An order as stored before these fields existed, so it is inserted past the schema. */
async function oldOrder({ email = 'guest@example.test', notes = [], payment, fields }: OldOrder) {
  const _id = new Types.ObjectId();
  await orders.collection.insertOne({
    _id,
    reference: `SA-${_id}`,
    email,
    items: [{ date: '2027-03-09' }, { date: '2027-03-02' }],
    notes,
    ...fields,
  });
  if (payment) await payments.collection.insertOne({ orderId: String(_id), ...payment });
  return _id;
}

const stored = (id: Types.ObjectId) => orders.findById(id).lean();
const refund = (amount: number, author = 'guest') => ({ text: `Refund ${amount}`, author });

describe('order backfill', () => {
  it('fills the trip days and the customer key', async () => {
    const id = await oldOrder({ email: 'Old.Guest@example.test' });

    expect(await service.run()).toBe(1);

    expect(await stored(id)).toMatchObject({
      firstTripDate: '2027-03-02',
      lastTripDate: '2027-03-09',
      customerKey: customerKey('old.guest@example.test', SECRET),
      refundedMinor: 0,
    });
  });

  it.each<[string, OldOrder, number]>([
    ['a refunded payment in full', { payment: { status: 'refunded', amountMinor: 900 } }, 900],
    [
      'a part refund from its note',
      {
        payment: { status: 'partially_refunded', amountMinor: 900 },
        notes: [refund(450, new Types.ObjectId().toString())],
      },
      450,
    ],
    [
      'nothing a staff member merely wrote',
      {
        payment: { status: 'partially_refunded', amountMinor: 900 },
        notes: [refund(450), refund(9999, 'staff@example.test')],
      },
      450,
    ],
    [
      'no more than was paid',
      { payment: { status: 'partially_refunded', amountMinor: 900 }, notes: [refund(5000)] },
      900,
    ],
    ['nothing for a payment still held', { payment: { status: 'paid', amountMinor: 900 } }, 0],
  ])('counts %s', async (_case, order, refunded) => {
    const id = await oldOrder(order);

    await service.run();

    expect((await stored(id))?.refundedMinor).toBe(refunded);
  });

  it('leaves the booking’s version alone: nothing about it changed', async () => {
    const updatedAt = new Date('2026-01-02T03:04:05.000Z');
    const id = await oldOrder({ fields: { updatedAt } });

    await service.run();

    expect((await stored(id)) as { updatedAt?: Date }).toMatchObject({ updatedAt });
  });

  it('changes nothing on a second run, and leaves newer orders alone', async () => {
    await oldOrder({ payment: { status: 'refunded', amountMinor: 900 } });
    const newer = await oldOrder({
      fields: { firstTripDate: '2027-01-01', lastTripDate: '2027-01-01', refundedMinor: 7 },
    });
    await service.run();
    const before = await orders.find().sort({ _id: 1 }).lean();

    expect(await service.run()).toBe(0);

    expect(await orders.find().sort({ _id: 1 }).lean()).toEqual(before);
    expect((await stored(newer))?.firstTripDate).toBe('2027-01-01');
  });

  it('keeps a larger amount recorded while it was running', async () => {
    const id = await oldOrder({ fields: { refundedMinor: 900 } });

    await service.run();

    expect((await stored(id))?.refundedMinor).toBe(900);
  });

  it('at boot, fills the ledger only after the orders', async () => {
    const id = await oldOrder({ payment: { status: 'refunded', amountMinor: 900 } });
    let filledFirst = false;
    ledgerRun.mockImplementation(async () => {
      filledFirst = (await stored(id))?.firstTripDate !== undefined;
      return 1;
    });

    await service.onApplicationBootstrap();

    expect(filledFirst).toBe(true);
  });

  it('works through more orders than one batch holds', async () => {
    await orders.collection.insertMany(
      Array.from({ length: 1201 }, (_, at) => ({
        reference: `SA-${at}`,
        email: 'many@example.test',
        items: [{ date: '2027-03-02' }],
      })),
    );

    expect(await service.run()).toBe(1201);
    expect(await orders.countDocuments({ firstTripDate: null })).toBe(0);
  });
});
