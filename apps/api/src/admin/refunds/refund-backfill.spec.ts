import mongoose, { Connection, Model, Types } from 'mongoose';
import { startMemoryMongo, stopMemoryMongo } from '../../database/memory-mongo';
import { Order, OrderSchema, Payment, PaymentSchema, Refund, RefundSchema } from '../../schemas';
import { RefundBackfillRepository } from './refund-backfill.repository';
import { RefundBackfillService } from './refund-backfill.service';

jest.setTimeout(120_000);

let connection: Connection;
let orders: Model<Order>;
let payments: Model<Payment>;
let refunds: Model<Refund>;
let service: RefundBackfillService;

beforeAll(async () => {
  connection = await mongoose.createConnection(await startMemoryMongo()).asPromise();
  orders = connection.model<Order>(Order.name, OrderSchema);
  payments = connection.model<Payment>(Payment.name, PaymentSchema);
  refunds = connection.model<Refund>(Refund.name, RefundSchema);
  await refunds.init();
  service = new RefundBackfillService(new RefundBackfillRepository(orders, payments, refunds));
});

afterAll(async () => {
  await connection?.close();
  await stopMemoryMongo();
});

beforeEach(async () => {
  await Promise.all([orders.deleteMany(), payments.deleteMany(), refunds.deleteMany()]);
});

const UPDATED = new Date('2026-05-01T00:00:00Z');

async function refundedPayment(
  status: string,
  notes: { at: string; text: string; author: string }[] = [],
  amountMinor = 900,
) {
  const orderId = new Types.ObjectId();
  const paymentId = new Types.ObjectId();
  await orders.collection.insertOne({ _id: orderId, reference: `SA-${orderId}`, notes });
  await payments.collection.insertOne({
    _id: paymentId,
    orderId: String(orderId),
    status,
    amountMinor,
    updatedAt: UPDATED,
  });
  return { orderId: String(orderId), paymentId: String(paymentId) };
}

const note = (text: string, at: string, author = 'guest') => ({ text, at, author });

describe('refund ledger backfill', () => {
  it('writes one dated entry for each refunded payment', async () => {
    const { orderId, paymentId } = await refundedPayment('refunded', [
      note('Refund 900', '2026-03-04T10:00:00.000Z'),
    ]);

    expect(await service.run()).toBe(1);

    expect(await refunds.findOne().lean()).toMatchObject({
      orderId,
      paymentId,
      amountMinor: 900,
      status: 'succeeded',
      actorId: 'system',
      createdAt: new Date('2026-03-04T10:00:00.000Z'),
      updatedAt: new Date('2026-03-04T10:00:00.000Z'),
    });
  });

  it('takes a part refund from its note, and dates one without a note by the payment', async () => {
    const part = await refundedPayment('partially_refunded', [
      note('Refund 400', '2026-03-05T10:00:00.000Z'),
    ]);
    const unnoted = await refundedPayment('refunded');

    await service.run();

    expect(await refunds.findOne({ orderId: part.orderId }).lean()).toMatchObject({
      amountMinor: 400,
    });
    expect((await refunds.findOne({ orderId: unnoted.orderId }).lean()) as object).toMatchObject({
      createdAt: UPDATED,
    });
  });

  it('writes nothing for money still held, or a part refund nobody noted', async () => {
    await refundedPayment('paid');
    await refundedPayment('partially_refunded');

    expect(await service.run()).toBe(0);
    expect(await refunds.countDocuments()).toBe(0);
  });

  it('adds nothing on a second run', async () => {
    await refundedPayment('refunded');
    await service.run();
    const before = await refunds.find().lean();

    expect(await service.run()).toBe(0);
    expect(await refunds.find().lean()).toEqual(before);
  });

  it('leaves alone a payment the ledger already knows', async () => {
    const { orderId, paymentId } = await refundedPayment('refunded');
    await refunds.create({
      orderId,
      paymentId,
      idempotencyKey: 'live',
      amountMinor: 900,
      status: 'succeeded',
      actorId: 'staff-1',
    });

    expect(await service.run()).toBe(0);
    expect(await refunds.countDocuments()).toBe(1);
  });

  it('inserts each entry once when two instances boot together', async () => {
    for (let at = 0; at < 3; at += 1) await refundedPayment('refunded');

    const [first, second] = await Promise.all([service.run(), service.run()]);

    expect(first + second).toBe(3);
    expect(await refunds.countDocuments()).toBe(3);
  });

  it('works through more payments than one batch holds', async () => {
    const order = await refundedPayment('refunded');
    await payments.collection.insertMany(
      Array.from({ length: 700 }, () => ({
        orderId: order.orderId,
        status: 'refunded',
        amountMinor: 1,
        updatedAt: UPDATED,
      })),
    );

    expect(await service.run()).toBe(701);
  });
});
