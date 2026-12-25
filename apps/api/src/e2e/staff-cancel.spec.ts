/** B25: staff cancel a booking and choose how much goes back. */
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { AuditRepository } from '../admin/platform/audit.repository';
import { isRefundSent, sendRefund } from '../commerce/stripe-refunds';
import { CancelService, type StaffCancel } from '../commerce/cancel.service';
import { Inventory, Order, Payment, Refund } from '../schemas';
import { Client, TestApp, contact, nextWeekday, startApp } from './harness';

jest.mock('../commerce/stripe-refunds', () => ({
  sendRefund: jest.fn(),
  isRefundSent: jest.fn(),
}));
const provider = jest.mocked(sendRefund);
const stripeHas = jest.mocked(isRefundSent);

jest.setTimeout(120_000);

let t: TestApp;
let day = 2;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));
const service = () => t.app.get(CancelService);
const record = jest.fn<Promise<void>, unknown[]>();

beforeAll(async () => {
  t = await startApp();
});

afterAll(async () => {
  await t?.close();
});

beforeEach(() => {
  record.mockReset().mockResolvedValue();
  provider.mockReset().mockResolvedValue();
  stripeHas.mockReset().mockResolvedValue(true);
});

async function booking({ isPaid = true } = {}) {
  day += 1;
  const browser = new Client(t.base);
  const tour = (await browser.get('/catalog/products/buggy-1000cc-two-seat')).body;
  const seat = { variantId: tour.variants[0].id, date: nextWeekday(day), slot: '08:00' };
  day = Math.max(day, 2) + 1;
  const pax = { adult: 2, child: 0, infant: 0 };
  await browser.post('/cart/items', { productId: tour.id, ...seat, pax, addons: [] });
  const started = await browser.post('/checkout/start', contact(`cancel${day}@example.test`));
  if (isPaid) await browser.post('/payments/dev/confirm', { paymentId: started.body.payment.id });
  const order = await model<Order>(Order.name).findById(started.body.orderId).lean();
  const id = started.body.orderId as string;
  return { id, reference: order!.reference, total: order!.totals.totalMinor, seat };
}

const request = (refundMinor: number): StaffCancel => ({
  reason: 'Sandstorm',
  refundMinor,
  actorId: 'staff-1',
});

async function stateOf(order: { id: string; seat: object }) {
  const stored = await model<Order>(Order.name).findById(order.id).lean();
  const seats = await model<Inventory>(Inventory.name).findOne(order.seat).lean();
  const ledger = await model<Refund>(Refund.name).find({ orderId: order.id }).lean();
  return {
    status: stored!.status,
    refunded: stored!.refundedMinor,
    reason: stored!.cancelReason,
    booked: seats!.booked,
    ledger: ledger.map((row) => row.amountMinor),
  };
}

describe('staff cancel', () => {
  it('returns the chosen part, frees the seat and keeps the reason', async () => {
    const order = await booking();

    const outcome = await service().cancelByStaff(order.id, request(10_000), record);

    expect(outcome).toEqual({ status: 'refunded', refundMinor: 10_000 });
    expect(await stateOf(order)).toEqual({
      status: 'refunded',
      refunded: 10_000,
      reason: 'Sandstorm',
      booked: 0,
      ledger: [10_000],
    });
    expect(record).toHaveBeenCalledWith(expect.anything(), outcome);
  });

  it('can keep the money', async () => {
    const order = await booking();

    expect(await service().cancelByStaff(order.id, request(0), record)).toEqual({
      status: 'cancelled',
      refundMinor: 0,
    });
    expect(await stateOf(order)).toMatchObject({ booked: 0, refunded: 0, ledger: [] });
    const payment = await model<Payment>(Payment.name).findOne({ orderId: order.id }).lean();
    expect(payment?.status).toBe('paid');
  });

  it('refuses more than was paid, changing nothing', async () => {
    const order = await booking();
    const before = await stateOf(order);

    await expect(
      service().cancelByStaff(order.id, request(order.total + 1), record),
    ).rejects.toMatchObject({ status: 409, code: 'REFUND_TOO_HIGH' });

    expect(await stateOf(order)).toEqual(before);
    expect(record).not.toHaveBeenCalled();
    // The claim was let go: it can be cancelled properly afterwards.
    await service().cancelByStaff(order.id, request(order.total), record);
  });

  it('refunds once and frees the seat once when two staff cancel together', async () => {
    const order = await booking();

    const results = await Promise.allSettled(
      [1, 2].map(() => service().cancelByStaff(order.id, request(order.total), record)),
    );

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(await stateOf(order)).toMatchObject({ booked: 0, ledger: [order.total] });
    expect(record).toHaveBeenCalledTimes(1);
  });

  it('cancels an unpaid booking, but never refunds it', async () => {
    const order = await booking({ isPaid: false });

    await expect(service().cancelByStaff(order.id, request(1), record)).rejects.toThrow(
      'REFUND_TOO_HIGH',
    );
    expect(await service().cancelByStaff(order.id, request(0), record)).toEqual({
      status: 'cancelled',
      refundMinor: 0,
    });
    expect(await stateOf(order)).toMatchObject({ reason: 'Sandstorm', ledger: [] });
  });

  it('refuses a booking already closed, and one that does not exist', async () => {
    const order = await booking();
    await service().cancelByStaff(order.id, request(0), record);

    await expect(service().cancelByStaff(order.id, request(0), record)).rejects.toThrow(
      'ORDER_CLOSED',
    );
    for (const id of ['not-an-id', '64b000000000000000000001']) {
      await expect(service().cancelByStaff(id, request(0), record)).rejects.toThrow('NOT_FOUND');
    }
  });

  it('can be finished after recording failed once the money had left', async () => {
    const order = await booking();
    record.mockRejectedValueOnce(new Error('audit unavailable'));

    await expect(service().cancelByStaff(order.id, request(order.total), record)).rejects.toThrow(
      'audit unavailable',
    );
    expect(await stateOf(order)).toMatchObject({ status: 'confirmed', ledger: [order.total] });
    await service().cancelByStaff(order.id, request(order.total), record);

    expect(await stateOf(order)).toMatchObject({
      status: 'refunded',
      refunded: order.total,
      booked: 0,
      ledger: [order.total],
    });
  });
});

/** Stripe sends the money, then the database refuses to record it. */
describe('a cancel retried after the database failed', () => {
  async function cardBooking() {
    const order = await booking();
    await model<Payment>(Payment.name).updateOne(
      { orderId: order.id },
      { $set: { provider: 'stripe', providerRef: 'pi_1' } },
    );
    jest.spyOn(AuditRepository.prototype, 'insert').mockRejectedValueOnce(new Error('db down'));
    return order;
  }

  /** The first attempt asked for half; Stripe sent it and the database then refused. */
  async function halfSent() {
    const order = await cardBooking();
    const half = order.total / 2;
    await expect(service().cancelByStaff(order.id, request(half), record)).rejects.toThrow(
      'db down',
    );
    return { order, half };
  }

  it('sends only the difference up to what staff now ask', async () => {
    const { order, half } = await halfSent();

    const outcome = await service().cancelByStaff(order.id, request(order.total), record);

    expect(outcome).toEqual({ status: 'refunded', refundMinor: order.total });
    expect(await stateOf(order)).toMatchObject({
      status: 'refunded',
      refunded: order.total,
      booked: 0,
      ledger: [half, order.total - half],
    });
    expect(provider).toHaveBeenCalledTimes(2);
    expect(provider).toHaveBeenLastCalledWith(
      expect.any(String),
      expect.objectContaining({ amountMinor: order.total - half, recordedMinor: half }),
    );
  });

  it.each([1, 2])('sends nothing when staff now ask for 1/%i of what was sent', async (part) => {
    const { order, half } = await halfSent();

    const outcome = await service().cancelByStaff(order.id, request(half / part), record);

    expect(outcome).toEqual({ status: 'refunded', refundMinor: half });
    expect(await stateOf(order)).toMatchObject({ refunded: half, ledger: [half] });
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it('tops a guest’s later cancel up to what the policy allows', async () => {
    const { order, half } = await halfSent();
    const stored = await model<Order>(Order.name).findById(order.id).lean();

    const reply = await service().cancel(order.id, { email: stored!.email });

    expect(reply).toEqual({ status: 'refunded', refundMinor: order.total });
    expect(await stateOf(order)).toMatchObject({
      status: 'refunded',
      refunded: order.total,
      ledger: [half, order.total - half],
    });
    expect(provider).toHaveBeenLastCalledWith(
      expect.any(String),
      expect.objectContaining({ amountMinor: order.total - half, recordedMinor: half }),
    );
  });

  it.each([
    ['the free window has closed', { 'items.$[].start': '2020-01-01T00:00:00.000Z' }],
    ['the booking is non-refundable', { 'items.$[].cancellation': { kind: 'non_refundable' } }],
  ])('records what already left, then refuses the guest when %s', async (_case, change) => {
    const { order, half } = await halfSent();
    const orders = model<Order>(Order.name);
    await orders.collection.updateOne({ reference: order.reference }, { $set: change });
    const stored = await orders.findById(order.id).lean();

    await expect(service().cancel(order.id, { email: stored!.email })).rejects.toMatchObject({
      status: 409,
    });

    expect(await stateOf(order)).toMatchObject({
      status: 'confirmed',
      refunded: half,
      ledger: [half],
    });
    expect((await orders.findById(order.id).lean())?.cancellingAt).toBeFalsy();
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it('does the same for the guest’s own cancel', async () => {
    const order = await cardBooking();
    const { email } = (await model<Order>(Order.name).findById(order.id).lean())!;
    await expect(service().cancel(order.id, { email })).rejects.toThrow('db down');

    await service().cancel(order.id, { email });

    expect(await stateOf(order)).toMatchObject({
      status: 'refunded',
      refunded: order.total,
      ledger: [order.total],
    });
    expect(provider).toHaveBeenCalledTimes(1);
  });
});
