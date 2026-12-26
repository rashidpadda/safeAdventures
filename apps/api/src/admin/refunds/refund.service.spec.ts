import mongoose, { Connection, Model, Types } from 'mongoose';
import { isRefundSent, sendRefund } from '../../commerce/stripe-refunds';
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

jest.mock('../../commerce/stripe-refunds', () => ({
  ...jest.requireActual('../../commerce/stripe-refunds'),
  sendRefund: jest.fn(),
  isRefundSent: jest.fn(),
}));
const provider = jest.mocked(sendRefund);
const stripeHas = jest.mocked(isRefundSent);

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
  stripeHas.mockReset().mockResolvedValue(false);
  await Promise.all(
    [orders, payments, refunds, logs].map((model: Model<any>) => model.deleteMany()),
  );
});

async function paid(fields: Record<string, unknown> = {}) {
  const orderId = new Types.ObjectId();
  const paymentId = new Types.ObjectId();
  await orders.collection.insertOne({
    _id: orderId,
    reference: `SA-${orderId}`,
    refundedMinor: 0,
    cancellingAt: CLAIMED,
  });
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

/** The money claim every order here is under, as a caller would have taken it. */
const CLAIMED = new Date();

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
  claimedAt: CLAIMED,
  ...fields,
});

const stateOf = async ({ orderId, paymentId }: { orderId: string; paymentId: string }) => ({
  refunded: (await orders.findById(orderId).lean())?.refundedMinor,
  payment: (await payments.findById(paymentId).lean())?.status,
  ledger: (await refunds.find({ orderId }).sort({ createdAt: 1 }).lean()).map((row) => row.status),
});

/** The provider is asked to send, and then this happens. */
const failsSending = (error: Error) =>
  provider.mockImplementationOnce(async (_key, outgoing) => {
    await outgoing.mayStart();
    throw error;
  });

describe('RefundService', () => {
  it('returns part of a payment: ledger, order, payment and audit agree', async () => {
    const money = await paid();

    expect(await service.refund(command(money))).toBe(true);

    expect(provider).toHaveBeenCalledWith(
      'sk_test_spec',
      expect.objectContaining({ paymentIntent: 'pi_1', amountMinor: 400, recordedMinor: 0 }),
    );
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

  it('tells the provider what is already recorded, and marks a full return refunded', async () => {
    const money = await paid();
    await service.refund(command(money));

    await service.refund(command(money, { amountMinor: 600 }));

    expect(provider).toHaveBeenLastCalledWith(
      'sk_test_spec',
      expect.objectContaining({ amountMinor: 600, recordedMinor: 400 }),
    );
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
    const failure = Object.assign(new Error('card declined'), { statusCode: 402 });
    failsSending(failure);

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

    expect(provider).toHaveBeenCalledWith(
      'sk_test_spec',
      expect.objectContaining({ paymentIntent: 'pi_late', amountMinor: 1000 }),
    );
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

  /** A request that died between asking Stripe and writing the database. */
  async function abandoned(money: { orderId: string; paymentId: string }, ageMs: number) {
    const at = new Date(Date.now() - ageMs);
    const { insertedId } = await refunds.collection.insertOne({
      ...money,
      idempotencyKey: `dead-${(serial += 1)}`,
      amountMinor: 500,
      status: 'pending',
      reason: 'Weather',
      actorId: 'staff-1',
      createdAt: at,
      updatedAt: at,
    });
    return String(insertedId);
  }
  const TEN_MINUTES = 10 * 60_000;

  it('records an abandoned refund the provider did send, then makes the new one', async () => {
    const money = await paid();
    const dead = await abandoned(money, TEN_MINUTES);
    stripeHas.mockResolvedValue(true);

    expect(await service.refund(command(money, { amountMinor: 500 }))).toBe(true);

    expect(stripeHas).toHaveBeenCalledWith('sk_test_spec', 'pi_1', dead);
    expect(await stateOf(money)).toEqual({
      refunded: 1000,
      payment: 'refunded',
      ledger: ['succeeded', 'succeeded'],
    });
    expect(await logs.countDocuments()).toBe(2);
  });

  it('fails an abandoned refund the provider never sent, freeing its amount', async () => {
    const money = await paid();
    await abandoned(money, TEN_MINUTES);

    await service.refund(command(money, { amountMinor: 1000 }));

    expect(await stateOf(money)).toMatchObject({
      refunded: 1000,
      ledger: ['failed', 'succeeded'],
    });
  });

  it('settles a young pending refund too: the claim means nobody else is sending it', async () => {
    const money = await paid();
    await abandoned(money, 0);
    stripeHas.mockResolvedValue(true);

    await expect(service.refund(command(money, { amountMinor: 600 }))).rejects.toThrow(
      'OVER_REFUNDABLE',
    );

    expect((await stateOf(money)).ledger).toEqual(['succeeded']);
  });

  it('sends nothing while a pending refund cannot be checked', async () => {
    const money = await paid();
    await abandoned(money, 0);
    stripeHas.mockRejectedValueOnce(new Error('still down'));

    await expect(service.refund(command(money))).rejects.toThrow('PROVIDER_UNCONFIRMED');

    expect(provider).not.toHaveBeenCalled();
    expect((await stateOf(money)).ledger).toEqual(['pending']);
  });

  it('records a refund whose answer was lost but which the provider has', async () => {
    const money = await paid();
    failsSending(new Error('timeout'));
    stripeHas.mockResolvedValue(true);

    expect(await service.refund(command(money))).toBe(true);

    expect(await stateOf(money)).toMatchObject({ refunded: 400, ledger: ['succeeded'] });
  });

  it('keeps the entry pending when the provider cannot say whether it sent', async () => {
    const money = await paid();
    failsSending(new Error('timeout'));
    stripeHas.mockRejectedValueOnce(new Error('still down'));

    await expect(service.refund(command(money))).rejects.toMatchObject({
      code: 'PROVIDER_UNCONFIRMED',
      status: 502,
    });

    expect(await stateOf(money)).toMatchObject({ refunded: 0, ledger: ['pending'] });
  });

  it('writes the order and the payment together or not at all', async () => {
    const money = await paid();
    const audit = jest.spyOn(AuditRepository.prototype, 'insert');
    audit.mockRejectedValueOnce(new Error('database down'));

    await expect(service.refund(command(money))).rejects.toThrow('database down');

    expect(await stateOf(money)).toEqual({ refunded: 0, payment: 'paid', ledger: ['pending'] });
    audit.mockRestore();
  });
});
