import mongoose, { Connection, Model, Types } from 'mongoose';
import { startMemoryMongo, stopMemoryMongo } from '../../database/memory-mongo';
import { Order, OrderSchema, Payment, PaymentSchema, Refund, RefundSchema } from '../../schemas';
import { TransactionRunner } from '../platform/transaction-runner';
import { RefundRepository, type RefundAsk } from './refund.repository';

jest.setTimeout(120_000);

let connection: Connection;
let orders: Model<Order>;
let refunds: Model<Refund>;
let repository: RefundRepository;
let transactions: TransactionRunner;

beforeAll(async () => {
  connection = await mongoose.createConnection(await startMemoryMongo()).asPromise();
  orders = connection.model<Order>(Order.name, OrderSchema);
  refunds = connection.model<Refund>(Refund.name, RefundSchema);
  await Promise.all([orders.init(), refunds.init()]);
  transactions = new TransactionRunner(connection);
  const payments = connection.model<Payment>(Payment.name, PaymentSchema);
  repository = new RefundRepository(orders, refunds, payments, transactions);
});

afterAll(async () => {
  await connection?.close();
  await stopMemoryMongo();
});

beforeEach(async () => {
  await Promise.all([orders.deleteMany(), refunds.deleteMany()]);
});

async function order(refundedMinor = 0) {
  const _id = new Types.ObjectId();
  await orders.collection.insertOne({ _id, reference: `SA-${_id}`, refundedMinor });
  return String(_id);
}

let serial = 0;
const ask = (orderId: string, fields: Partial<RefundAsk> = {}): RefundAsk => ({
  orderId,
  paymentId: 'payment-1',
  idempotencyKey: `key-${(serial += 1)}`,
  amountMinor: 400,
  paidMinor: 1000,
  reason: 'Guest asked',
  actorId: 'staff-1',
  ...fields,
});

const settle = (refundId: string, status: 'succeeded' | 'failed') =>
  transactions.run((session) => repository.settle(refundId, status, session));

async function reserved(request: RefundAsk) {
  const outcome = await repository.reserve(request);
  if (outcome.kind !== 'reserved') throw new Error(`Not reserved: ${outcome.kind}`);
  return outcome.refundId;
}

describe('refund ledger', () => {
  it('reserves a pending entry', async () => {
    const id = await order();

    await reserved(ask(id));

    expect(await refunds.findOne().lean()).toMatchObject({
      orderId: id,
      paymentId: 'payment-1',
      amountMinor: 400,
      status: 'pending',
      reason: 'Guest asked',
      actorId: 'staff-1',
    });
  });

  it('never lets parallel requests reserve more than was paid', async () => {
    const id = await order();

    const outcomes = await Promise.all(
      Array.from({ length: 6 }, () => repository.reserve(ask(id))),
    );

    expect(outcomes.filter((outcome) => outcome.kind === 'reserved')).toHaveLength(2);
    expect(outcomes.filter((outcome) => outcome.kind === 'over_cap')).toHaveLength(4);
    expect(await refunds.countDocuments()).toBe(2);
  });

  it('counts money already returned outside the ledger', async () => {
    const id = await order(700);

    expect((await repository.reserve(ask(id))).kind).toBe('over_cap');
    expect((await repository.reserve(ask(id, { amountMinor: 300 }))).kind).toBe('reserved');
  });

  it('frees the amount of a failed refund for another', async () => {
    const id = await order();
    await settle(await reserved(ask(id, { amountMinor: 1000 })), 'failed');

    expect((await repository.reserve(ask(id, { amountMinor: 1000 }))).kind).toBe('reserved');
  });

  it('reserves one key once, however many ask at the same moment', async () => {
    const id = await order();
    const request = ask(id);

    const outcomes = await Promise.all([1, 2, 3].map(() => repository.reserve(request)));

    expect(outcomes.map((outcome) => outcome.kind).sort()).toEqual([
      'in_progress',
      'in_progress',
      'reserved',
    ]);
    expect(await refunds.countDocuments()).toBe(1);
  });

  it('answers a repeat of a succeeded refund without reserving again', async () => {
    const request = ask(await order());
    await settle(await reserved(request), 'succeeded');

    expect((await repository.reserve(request)).kind).toBe('already_succeeded');
    expect(await refunds.countDocuments()).toBe(1);
  });

  it('tries a failed refund again under its key', async () => {
    const request = ask(await order());
    const first = await reserved(request);
    await settle(first, 'failed');

    expect(await reserved(request)).toBe(first);
    expect((await refunds.findById(first).lean())?.status).toBe('pending');
  });

  it('takes over a pending refund that was abandoned', async () => {
    const request = ask(await order());
    const first = await reserved(request);
    const longAgo = new Date(Date.now() - 6 * 60_000);
    await refunds.collection.updateOne({}, { $set: { updatedAt: longAgo } });

    expect(await reserved(request)).toBe(first);
    expect((await repository.reserve(request)).kind).toBe('in_progress');
  });

  it.each([
    ['another amount', { amountMinor: 100 }],
    ['another payment', { paymentId: 'payment-2' }],
    ['another order', {}],
  ])('refuses a key used for %s', async (_case, change) => {
    const request = ask(await order());
    await reserved(request);
    const other = Object.keys(change).length > 0 ? request.orderId : await order();

    const outcome = await repository.reserve({ ...request, ...change, orderId: other });

    expect(outcome.kind).toBe('key_reused');
    expect(await refunds.countDocuments()).toBe(1);
  });

  it('settles a pending entry once', async () => {
    const id = await reserved(ask(await order()));

    expect(await settle(id, 'succeeded')).toBe(true);
    expect(await settle(id, 'failed')).toBe(false);
    expect((await refunds.findById(id).lean())?.status).toBe('succeeded');
  });

  it('answers over_cap for an order that does not exist', async () => {
    expect((await repository.reserve(ask(String(new Types.ObjectId())))).kind).toBe('over_cap');
  });
});
