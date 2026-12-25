import mongoose, { Connection, Model, Types } from 'mongoose';
import { refundUpTo } from '../../commerce/stripe-refunds';
import { startMemoryMongo, stopMemoryMongo } from '../../database/memory-mongo';
import {
  AuditLog,
  AuditLogSchema,
  Order,
  OrderSchema,
  Payment,
  PaymentSchema,
  Refund,
  RefundSchema,
} from '../../schemas';
import { AuditRepository } from '../platform/audit.repository';
import { AuditWriter } from '../platform/audit.writer';
import { TransactionRunner } from '../platform/transaction-runner';
import { RefundRepository } from './refund.repository';
import { RefundService, type RefundCommand } from './refund.service';

jest.mock('../../commerce/stripe-refunds', () => ({ refundUpTo: jest.fn() }));
const provider = jest.mocked(refundUpTo);

jest.setTimeout(120_000);

let connection: Connection;
let orders: Model<Order>;
let payments: Model<Payment>;
let refunds: Model<Refund>;
let logs: Model<AuditLog>;
let service: RefundService;

beforeAll(async () => {
  connection = await mongoose.createConnection(await startMemoryMongo()).asPromise();
  orders = connection.model<Order>(Order.name, OrderSchema);
  payments = connection.model<Payment>(Payment.name, PaymentSchema);
  refunds = connection.model<Refund>(Refund.name, RefundSchema);
  logs = connection.model<AuditLog>(AuditLog.name, AuditLogSchema);
  await Promise.all([orders.init(), refunds.init(), logs.init()]);
  const transactions = new TransactionRunner(connection);
  service = new RefundService(
    new RefundRepository(orders, refunds, payments, transactions),
    transactions,
    new AuditWriter(new AuditRepository(logs)),
    { get: () => 'sk_test_spec' } as never,
  );
});

afterAll(async () => {
  await connection?.close();
  await stopMemoryMongo();
});

beforeEach(async () => {
  provider.mockReset().mockResolvedValue();
  await Promise.all(
    [orders, payments, refunds, logs].map((model: Model<any>) => model.deleteMany()),
  );
});

async function paid(fields: Record<string, unknown> = {}) {
  const orderId = new Types.ObjectId();
  const paymentId = new Types.ObjectId();
  await orders.collection.insertOne({ _id: orderId, reference: `SA-${orderId}`, refundedMinor: 0 });
  await payments.collection.insertOne({
    _id: paymentId,
    orderId: String(orderId),
    provider: 'stripe',
    providerRef: 'pi_1',
    status: 'paid',
    amountMinor: 1000,
    ...fields,
  });
  return { orderId: String(orderId), paymentId: String(paymentId) };
}

let serial = 0;
const command = (
  money: { orderId: string; paymentId: string },
  fields: Partial<RefundCommand> = {},
): RefundCommand => ({
  ...money,
  amountMinor: 400,
  idempotencyKey: `key-${(serial += 1)}`,
  reason: 'Weather',
  actorId: 'staff-1',
  ...fields,
});

const stateOf = async ({ orderId, paymentId }: { orderId: string; paymentId: string }) => ({
  refunded: (await orders.findById(orderId).lean())?.refundedMinor,
  payment: (await payments.findById(paymentId).lean())?.status,
  ledger: (await refunds.find({ orderId }).sort({ createdAt: 1 }).lean()).map((row) => row.status),
});

describe('RefundService', () => {
  it('returns part of a payment: ledger, order, payment and audit agree', async () => {
    const money = await paid();

    expect(await service.refund(command(money))).toBe(true);

    expect(provider).toHaveBeenCalledWith('sk_test_spec', 'pi_1', 400);
    expect(await stateOf(money)).toEqual({
      refunded: 400,
      payment: 'partially_refunded',
      ledger: ['succeeded'],
    });
    expect(await logs.findOne().lean()).toMatchObject({
      actorId: 'staff-1',
      action: 'order.refund',
      entityType: 'order',
      entityId: money.orderId,
      meta: { amountMinor: 400, reason: 'Weather' },
    });
  });

  it('asks the provider for the running total, and marks a full return refunded', async () => {
    const money = await paid();
    await service.refund(command(money));

    await service.refund(command(money, { amountMinor: 600 }));

    expect(provider).toHaveBeenLastCalledWith('sk_test_spec', 'pi_1', 1000);
    expect(await stateOf(money)).toMatchObject({ refunded: 1000, payment: 'refunded' });
  });

  it('moves no money the second time the same key is used', async () => {
    const money = await paid();
    const once = command(money);
    await service.refund(once);

    expect(await service.refund(once)).toBe(false);

    expect(provider).toHaveBeenCalledTimes(1);
    expect((await stateOf(money)).refunded).toBe(400);
  });

  it('refuses more than is left, before the provider is asked', async () => {
    const money = await paid();
    await service.refund(command(money, { amountMinor: 700 }));
    provider.mockClear();

    await expect(service.refund(command(money))).rejects.toThrow('OVER_REFUNDABLE');

    expect(provider).not.toHaveBeenCalled();
  });

  it('changes nothing but the ledger when the provider fails, and can be tried again', async () => {
    const money = await paid();
    const attempt = command(money);
    const failure = new Error('card network down');
    provider.mockRejectedValueOnce(failure);

    await expect(service.refund(attempt)).rejects.toMatchObject({
      code: 'PROVIDER_FAILED',
      status: 409,
      cause: failure,
    });
    expect(await stateOf(money)).toEqual({ refunded: 0, payment: 'paid', ledger: ['failed'] });
    expect(await logs.countDocuments()).toBe(0);
    expect(await service.refund(attempt)).toBe(true);
    expect((await stateOf(money)).ledger).toEqual(['succeeded']);
  });

  it('fails loudly on a card payment with no payment reference, returning nothing', async () => {
    const money = await paid({ providerRef: 'cs_session_only' });

    await expect(service.refund(command(money))).rejects.toThrow('PROVIDER_FAILED');

    expect(await stateOf(money)).toMatchObject({ refunded: 0, payment: 'paid' });
    expect(provider).not.toHaveBeenCalled();
  });

  it('records a test payment’s refund without calling any provider', async () => {
    const money = await paid({ provider: 'dev', providerRef: 'dev_1' });

    await service.refund(command(money));

    expect(provider).not.toHaveBeenCalled();
    expect((await stateOf(money)).refunded).toBe(400);
  });

  it('uses the reference the caller knows better than the stored one', async () => {
    const money = await paid({ providerRef: 'pending_x', status: 'requires_action' });

    await service.refund(command(money, { providerRef: 'pi_late', amountMinor: 1000 }));

    expect(provider).toHaveBeenCalledWith('sk_test_spec', 'pi_late', 1000);
    expect((await payments.findById(money.paymentId).lean())?.providerRef).toBe('pi_late');
  });

  it('lets parallel refunds return no more than was paid', async () => {
    const money = await paid();

    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () => service.refund(command(money))),
    );

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(2);
    expect((await stateOf(money)).refunded).toBe(800);
  });
});
