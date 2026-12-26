import mongoose, { Connection, Model, Types } from 'mongoose';
import { startMemoryMongo, stopMemoryMongo } from '../../database/memory-mongo';
import {
  Addon,
  AddonSchema,
  Order,
  OrderSchema,
  Payment,
  PaymentSchema,
  Refund,
  RefundSchema,
  Voucher,
  VoucherSchema,
} from '../../schemas';
import { OrderDetailRepository } from './order-detail.repository';

jest.setTimeout(120_000);

let connection: Connection;
let orders: Model<Order>;
let payments: Model<Payment>;
let vouchers: Model<Voucher>;
let addons: Model<Addon>;
let repository: OrderDetailRepository;

beforeAll(async () => {
  connection = await mongoose.createConnection(await startMemoryMongo()).asPromise();
  orders = connection.model<Order>(Order.name, OrderSchema);
  payments = connection.model<Payment>(Payment.name, PaymentSchema);
  vouchers = connection.model<Voucher>(Voucher.name, VoucherSchema);
  addons = connection.model<Addon>(Addon.name, AddonSchema);
  await Promise.all([orders.init(), payments.init(), vouchers.init()]);
  const refunds = connection.model<Refund>(Refund.name, RefundSchema);
  repository = new OrderDetailRepository(orders, payments, vouchers, addons, refunds);
});

afterAll(async () => {
  await connection?.close();
  await stopMemoryMongo();
});

beforeEach(async () => {
  await Promise.all(
    [orders, payments, vouchers, addons].map((model: Model<any>) => model.deleteMany()),
  );
});

async function order(fields: Record<string, unknown> = {}) {
  const _id = new Types.ObjectId();
  await orders.collection.insertOne({
    _id,
    reference: `SA-${_id}`,
    status: 'confirmed',
    customerKey: 'key-a',
    refundedMinor: 0,
    createdAt: new Date(Date.UTC(2027, 0, 1)),
    items: [],
    ...fields,
  });
  return String(_id);
}

const payment = (orderId: string, status: string, amountMinor: number, day = 1) => ({
  orderId,
  status,
  amountMinor,
  createdAt: new Date(Date.UTC(2027, 0, day)),
});

/** The number of database commands `work` sends. */
async function commandsOf(work: () => Promise<unknown>) {
  let commands = 0;
  connection.set('debug', () => (commands += 1));
  await work();
  connection.set('debug', false);
  return commands;
}

describe('order detail reads', () => {
  it('answers null for an id that is not one, or names nothing', async () => {
    expect(await repository.order('not-an-id')).toBeNull();
    expect(await repository.order(String(new Types.ObjectId()))).toBeNull();
  });

  it('reads an order’s payments oldest first, its vouchers and its extras', async () => {
    const extra = new Types.ObjectId();
    await addons.collection.insertOne({ _id: extra, name: { en: 'Quad bike' } });
    const id = await order({ items: [{ addons: [{ id: String(extra), qty: 1 }] }] });
    await payments.collection.insertMany([
      payment(id, 'paid', 900, 2),
      payment(id, 'failed', 900, 1),
      payment('another-order', 'paid', 1),
    ]);
    await vouchers.collection.insertOne({ orderId: id, code: 'V1', orderItemId: 'i1' });

    const related = await repository.related((await repository.order(id))!);

    expect(related.payments.map((row) => row.status)).toEqual(['failed', 'paid']);
    expect(related.vouchers.map((row) => row.code)).toEqual(['V1']);
    expect(related.addons.map((row) => row.name.en)).toEqual(['Quad bike']);
  });

  it('gathers one customer’s bookings, leaving out checkouts that never became one', async () => {
    const first = await order({ createdAt: new Date(Date.UTC(2026, 5, 1)) });
    const cancelled = await order({ status: 'cancelled', refundedMinor: 400 });
    await order({ status: 'failed' });
    await order({ status: 'pending_payment' });
    await order({ customerKey: 'key-b' });
    await payments.collection.insertMany([
      payment(first, 'paid', 1000),
      payment(cancelled, 'partially_refunded', 900),
    ]);

    const customer = await repository.customer('key-a');

    expect(customer.orders.map((row) => String(row._id)).sort()).toEqual([first, cancelled].sort());
    expect(customer.payments.map((row) => row.amountMinor).sort()).toEqual([1000, 900]);
  });

  it('asks the database the same number of questions for one booking as for many', async () => {
    const id = await order();
    const read = async () => {
      const found = (await repository.order(id))!;
      await Promise.all([repository.related(found), repository.customer('key-a')]);
    };
    const forOne = await commandsOf(read);
    for (let more = 0; more < 20; more += 1) await order();

    expect(await commandsOf(read)).toBe(forOne);
    expect(forOne).toBeGreaterThan(0);
  });
});
