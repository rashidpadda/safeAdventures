/** P1 (one cancel per order) and P1b (late payment). Real replica set, Stripe mocked. */
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { AuditRepository } from '../admin/platform/audit.repository';
import { TransactionRunner } from '../admin/platform/transaction-runner';
import { RefundService } from '../admin/refunds/refund.service';
import { BookingService } from '../commerce/booking.service';
import { OrderStateRepository } from '../commerce/order-state.repository';
import { Hold, Inventory, Order, Payment, Promo, Refund, Voucher } from '../schemas';
import { Client, TestApp, contact, nextWeekday, startApp } from './harness';

const mockStripe = {
  refunds: [] as { key?: string; intent: string; amount: number; status: string }[],
  failedKeys: new Set<string>(),
  expired: [] as string[],
  /** Sessions the guest has already paid: Stripe refuses to expire them. */
  paid: new Set<string>(),
  isRetrieveDown: false,
  shouldFailRefund: false,
  shouldLoseAnswer: false,
  /** While set, a refund call waits here: Stripe being slow. */
  gate: null as Promise<void> | null,
  refundCalls: 0,
  sessions: 0,
};
jest.mock('stripe', () => ({
  __esModule: true,
  default: class {
    checkout = {
      sessions: {
        create: async () => {
          mockStripe.sessions += 1;
          return { id: `cs_test_${mockStripe.sessions}`, url: 'https://pay.example.test' };
        },
        expire: async (id: string) => {
          if (mockStripe.paid.has(id)) throw new Error('This session is complete');
          mockStripe.expired.push(id);
        },
        retrieve: async (id: string) => {
          if (mockStripe.isRetrieveDown) throw new Error('Stripe is unavailable');
          return { id, payment_status: mockStripe.paid.has(id) ? 'paid' : 'unpaid' };
        },
      },
    };
    refunds = {
      list: async (params: { payment_intent: string }) => ({
        data: mockStripe.refunds.filter((refund) => refund.intent === params.payment_intent),
      }),
      create: async (
        params: { payment_intent: string; amount: number },
        options?: { idempotencyKey?: string },
      ) => {
        mockStripe.refundCalls += 1;
        await new Promise((done) => setTimeout(done, 100));
        await mockStripe.gate;
        const key = options?.idempotencyKey;
        // Stripe saves the first answer under a key, a failure included.
        if (key && mockStripe.failedKeys.has(key)) throw new Error('Saved failure');
        if (mockStripe.shouldFailRefund) {
          if (key) mockStripe.failedKeys.add(key);
          // A plain refusal: Stripe answered, and nothing was done.
          throw Object.assign(new Error('Stripe refused'), { statusCode: 400 });
        }
        if (!key || !mockStripe.refunds.some((refund) => refund.key === key)) {
          const { payment_intent: intent, amount } = params;
          mockStripe.refunds.push({ key, intent, amount, status: 'succeeded' });
        }
        if (mockStripe.shouldLoseAnswer) throw new Error('Connection reset');
        return { id: 're_test' };
      },
    };
    webhooks = { constructEvent: (raw: Buffer) => JSON.parse(raw.toString()) };
  },
}));

jest.setTimeout(120_000);

let t: TestApp;
let product: { id: string; variants: { id: string }[] };
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));

beforeAll(async () => {
  t = await startApp({
    PAYMENT_PROVIDER: 'stripe',
    STRIPE_SECRET_KEY: 'sk_test_mock',
    STRIPE_WEBHOOK_SECRET: 'whsec_mock',
  });
  product = (await new Client(t.base).get('/catalog/products/buggy-1000cc-two-seat')).body;
});
afterAll(async () => {
  await t?.close();
});
beforeEach(() => {
  mockStripe.refunds.length = 0;
  mockStripe.expired.length = 0;
  mockStripe.paid.clear();
  mockStripe.isRetrieveDown = false;
  mockStripe.shouldFailRefund = false;
  mockStripe.shouldLoseAnswer = false;
  mockStripe.gate = null;
  mockStripe.refundCalls = 0;
  jest.restoreAllMocks();
});

let day = 3;
let number = 0;
const usedDates = new Set<string>();
function freshDate() {
  while (usedDates.has(nextWeekday(day))) day += 1;
  usedDates.add(nextWeekday(day));
  return nextWeekday(day);
}
/** A checked-out, unpaid order on a day no other test uses. */
async function newOrder() {
  number += 1;
  const browser = new Client(t.base);
  const item = {
    productId: product.id,
    variantId: product.variants[0].id,
    date: freshDate(),
    slot: '08:00',
    pax: { adult: 2, child: 0, infant: 0 },
    addons: [],
  };
  expect((await browser.post('/cart/items', item)).status).toBe(201);
  const email = `late${number}@example.com`;
  const start = await browser.post('/checkout/start', { ...contact(email), locale: 'en' });
  expect(start.status).toBe(201);
  const id: string = start.body.orderId;
  const payment = await model<Payment>(Payment.name).findOne({ orderId: id }).lean();
  const seat = { variantId: item.variantId, date: item.date, slot: item.slot };
  const session = payment!.providerRef;
  return { id, email, seat, session, intent: `pi_${number}`, browser, item };
}
type Booked = Awaited<ReturnType<typeof newOrder>>;

let events = 0;
async function send(type: string, object: object) {
  events += 1;
  const response = await fetch(`${t.base}/payments/webhook/stripe`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'stripe-signature': 'mock' },
    body: JSON.stringify({ id: `evt_${events}`, type, data: { object } }),
  });
  return response.status;
}
const pay = (order: Booked) =>
  send('checkout.session.completed', {
    id: order.session,
    payment_status: 'paid',
    payment_intent: order.intent,
  });
const cancel = (order: Booked) =>
  new Client(t.base).post(`/orders/${order.id}/cancel`, { email: order.email });

async function stateOf(order: Booked) {
  const [saved, payment, seats, vouchers] = await Promise.all([
    model<Order>(Order.name).findById(order.id).lean(),
    model<Payment>(Payment.name).findOne({ orderId: order.id }).lean(),
    model<Inventory>(Inventory.name).findOne(order.seat).lean(),
    model<Voucher>(Voucher.name).countDocuments({ orderId: order.id }),
  ]);
  return {
    order: saved!.status,
    payment: payment!.status,
    booked: seats!.booked,
    held: seats!.held,
    vouchers,
  };
}

const sweep = () =>
  (t.app.get(BookingService) as unknown as { sweepOnce(): Promise<void> }).sweepOnce();
async function expire(order: Booked) {
  await model<Hold>(Hold.name).updateMany({ orderId: order.id }, { expiresAt: new Date(0) });
  await sweep();
}
const fill = async (order: Booked) => {
  const seats = model<Inventory>(Inventory.name);
  const slot = await seats.findOne(order.seat).lean();
  await seats.updateOne(order.seat, { booked: slot!.capacity });
  return slot!.capacity;
};

describe('P1: one cancel per order', () => {
  it('T1 two parallel cancels refund once and release the seats once', async () => {
    const order = await newOrder();
    await pay(order);
    const before = await stateOf(order);
    const replies = await Promise.all([cancel(order), cancel(order)]);
    expect(mockStripe.refunds).toHaveLength(1);
    const after = await stateOf(order);
    expect(after).toMatchObject({ order: 'refunded', booked: before.booked - 1 });
    expect(replies.filter((reply) => reply.status === 409).length).toBeLessThanOrEqual(1);
    expect(replies.some((reply) => reply.status === 201)).toBe(true);
  });

  it('T2 a failed refund changes nothing and the next try works', async () => {
    const order = await newOrder();
    await pay(order);
    const before = await stateOf(order);
    mockStripe.shouldFailRefund = true;
    expect((await cancel(order)).status).toBe(500);
    expect(await stateOf(order)).toEqual(before);
    mockStripe.shouldFailRefund = false;
    expect((await cancel(order)).status).toBe(201);
    expect(mockStripe.refunds).toHaveLength(1);
    expect((await stateOf(order)).order).toBe('refunded');
  });

  it('T3 a payment landing during a cancel is refunded, not lost', async () => {
    const order = await newOrder();
    const state = t.app.get(OrderStateRepository);
    const original = state.closeUnpaid.bind(state);
    jest.spyOn(state, 'closeUnpaid').mockImplementationOnce(async (...args) => {
      await pay(order);
      return original(...args);
    });
    await cancel(order);
    expect(mockStripe.refunds).toHaveLength(1);
    expect((await stateOf(order)).order).toBe('refunded');
  });
});

/** What the order says has been given back, and what it cost. */
async function moneyOf(order: { id: string }) {
  const stored = await model<Order>(Order.name).findById(order.id).lean();
  return { refunded: stored?.refundedMinor, total: stored?.totals.totalMinor };
}

describe('B17: the order records what was given back', () => {
  it('counts a cancel once, however many times it is asked', async () => {
    const order = await newOrder();
    await pay(order);

    await Promise.all([cancel(order), cancel(order)]);
    await cancel(order);

    const { refunded, total } = await moneyOf(order);
    expect(refunded).toBe(total);
  });

  it('counts a late payment that was sent back, once', async () => {
    const order = await newOrder();
    await cancel(order);

    await pay(order);
    await send('payment_intent.succeeded', { id: order.intent });

    const { refunded, total } = await moneyOf(order);
    expect(refunded).toBe(total);
  });

  it('counts nothing when the refund fails', async () => {
    const order = await newOrder();
    await pay(order);
    mockStripe.shouldFailRefund = true;

    await cancel(order);
    mockStripe.shouldFailRefund = false;

    expect((await moneyOf(order)).refunded).toBe(0);
  });
});

describe('B23: cancel goes through the refund ledger', () => {
  const ledgerOf = async (order: Booked) =>
    (
      await model<Refund>(Refund.name).find({ orderId: order.id }).sort({ createdAt: 1 }).lean()
    ).map((row) => [row.amountMinor, row.status]);

  async function refundPart(order: Booked, amountMinor: number) {
    const payment = await model<Payment>(Payment.name).findOne({ orderId: order.id }).lean();
    const claimedAt = await t.app.get(OrderStateRepository).claimMoney(order.id);
    await t.app.get(RefundService).refund({
      claimedAt: claimedAt!,
      orderId: order.id,
      paymentId: String(payment!._id),
      amountMinor,
      idempotencyKey: `part-${order.id}`,
      reason: 'Short drive',
      actorId: 'staff-1',
    });
    await t.app.get(OrderStateRepository).releaseCancel(order.id, claimedAt!);
  }

  it('writes one entry for a cancel', async () => {
    const order = await newOrder();
    await pay(order);

    await cancel(order);

    const { total } = await moneyOf(order);
    expect(await ledgerOf(order)).toEqual([[total, 'succeeded']]);
  });

  it('returns only the rest when part was already given back', async () => {
    const order = await newOrder();
    await pay(order);
    await refundPart(order, 10_000);

    const reply = await cancel(order);

    const { total, refunded } = await moneyOf(order);
    expect(reply.body).toEqual({ status: 'refunded', refundMinor: total! - 10_000 });
    expect(refunded).toBe(total);
    expect(mockStripe.refunds.reduce((sum, refund) => sum + refund.amount, 0)).toBe(total);
    expect((await stateOf(order)).payment).toBe('refunded');
  });

  it('writes one entry for a late payment, however many events arrive', async () => {
    const order = await newOrder();
    await cancel(order);

    await Promise.all([pay(order), send('payment_intent.succeeded', { id: order.intent })]);
    await pay(order);

    const { total, refunded } = await moneyOf(order);
    expect(await ledgerOf(order)).toEqual([[total, 'succeeded']]);
    expect(refunded).toBe(total);
  });

  it('leaves a failed entry, and the money counted once after the retry', async () => {
    const order = await newOrder();
    await pay(order);
    mockStripe.shouldFailRefund = true;
    await cancel(order);
    mockStripe.shouldFailRefund = false;
    const { total } = await moneyOf(order);
    expect(await ledgerOf(order)).toEqual([[total, 'failed']]);

    await cancel(order);

    expect(await ledgerOf(order)).toEqual([[total, 'succeeded']]);
    expect((await moneyOf(order)).refunded).toBe(total);
  });
});

describe('P1b: late payment', () => {
  it('T4 paying after a cancel keeps it cancelled, refunds once and issues nothing', async () => {
    const order = await newOrder();
    await cancel(order);
    const before = await stateOf(order);
    await pay(order);
    expect(mockStripe.refunds).toHaveLength(1);
    expect(await stateOf(order)).toEqual({ ...before, payment: 'refunded' });
    expect(t.mail.sent.at(-1)?.heading).toBe('Payment refunded');
  });

  it('T5 paying after the hold expired books the seats when they are free', async () => {
    const order = await newOrder();
    await expire(order);
    const before = await stateOf(order);
    await pay(order);
    expect(await stateOf(order)).toEqual({
      order: 'confirmed',
      payment: 'paid',
      booked: before.booked + 1,
      held: 0,
      vouchers: 1,
    });
  });

  it('T5 paying after the hold expired refunds when the seats are gone', async () => {
    const order = await newOrder();
    await expire(order);
    const capacity = await fill(order);
    await pay(order);
    expect(mockStripe.refunds).toHaveLength(1);
    expect(await stateOf(order)).toMatchObject({
      order: 'failed',
      payment: 'refunded',
      booked: capacity,
      vouchers: 0,
    });
  });

  it('T6 a second Stripe event after a refunded cancel changes nothing', async () => {
    const order = await newOrder();
    await pay(order);
    await cancel(order);
    const before = await stateOf(order);
    await send('payment_intent.succeeded', { id: order.intent });
    expect(await stateOf(order)).toEqual(before);
  });

  it('T7 a payment arriving after the hold is gone never confirms without seats', async () => {
    const order = await newOrder();
    // As the sweep leaves things half way: the hold is deleted, the order still waits.
    await model<Hold>(Hold.name).deleteMany({ orderId: order.id });
    const capacity = await fill(order);
    await pay(order);
    expect(await stateOf(order)).toMatchObject({ booked: capacity, vouchers: 0 });
    expect((await stateOf(order)).order).not.toBe('confirmed');
  });

  it('T8 both event types for one late payment refund once and write once', async () => {
    const order = await newOrder();
    await cancel(order);
    const mails = t.mail.sent.length;
    await Promise.all([pay(order), send('payment_intent.succeeded', { id: order.intent })]);
    await pay(order);
    await send('payment_intent.succeeded', { id: order.intent });
    expect(mockStripe.refunds).toHaveLength(1);
    expect(t.mail.sent.length - mails).toBe(1);
  });

  it('T9 a refund that fails is tried again when Stripe resends', async () => {
    const order = await newOrder();
    await cancel(order);
    mockStripe.shouldFailRefund = true;
    expect(await pay(order)).toBe(500);
    mockStripe.shouldFailRefund = false;
    expect(await pay(order)).toBe(200);
    expect(mockStripe.refunds).toHaveLength(1);
  });
});

/** A seat comes free between a late payment's refund and Stripe sending the event again. */
describe('S1: a payment being refunded can never confirm the booking', () => {
  async function soldOut() {
    const order = await newOrder();
    await expire(order);
    const capacity = await fill(order);
    const freeSeats = () =>
      model<Inventory>(Inventory.name).updateOne(order.seat, { booked: capacity - 2 });
    return { order, freeSeats };
  }

  it('T17 not while Stripe is still working on the refund', async () => {
    const { order, freeSeats } = await soldOut();
    let release = () => {};
    mockStripe.gate = new Promise<void>((resolve) => (release = resolve));
    const first = pay(order);
    while (mockStripe.refundCalls === 0) await new Promise((done) => setTimeout(done, 20));
    await freeSeats();

    await pay(order);
    release();
    await first;

    expect(await stateOf(order)).toMatchObject({
      order: 'failed',
      payment: 'refunded',
      vouchers: 0,
    });
    expect(mockStripe.refunds).toHaveLength(1);
  });

  it('T18 not after the database failed to record the refund', async () => {
    const { order, freeSeats } = await soldOut();
    jest.spyOn(AuditRepository.prototype, 'insert').mockRejectedValueOnce(new Error('db down'));
    expect(await pay(order)).toBe(500);
    await freeSeats();

    await pay(order);

    expect(await stateOf(order)).toMatchObject({ order: 'failed', vouchers: 0 });
    // Once the dead attempt is old enough to take over, the redelivery records it.
    await model<Refund>(Refund.name).collection.updateMany(
      { orderId: order.id },
      { $set: { updatedAt: new Date(0) } },
    );
    expect(await pay(order)).toBe(200);
    expect(await stateOf(order)).toMatchObject({ payment: 'refunded', vouchers: 0 });
    expect(mockStripe.refunds).toHaveLength(1);
  });
});

describe('S1: confirming and refunding one payment at the same moment', () => {
  it('T19 a confirmation that read the payment before the refund was decided gives way', async () => {
    const order = await newOrder();
    const transactions = t.app.get(TransactionRunner);
    const run = transactions.run.bind(transactions);
    jest.spyOn(transactions, 'run').mockImplementationOnce(async (work) => {
      await model<Payment>(Payment.name).updateOne(
        { orderId: order.id },
        { refundStartedAt: new Date() },
      );
      return run(work);
    });

    await pay(order);

    expect(await stateOf(order)).toMatchObject({ order: 'pending_payment', vouchers: 0 });
  });

  it('T20 a refund decided just after another delivery confirmed is not made', async () => {
    const order = await newOrder();
    await expire(order);
    const capacity = await fill(order);
    const bookings = t.app.get(BookingService) as unknown as {
      claimLateRefund(paymentId: string): Promise<boolean>;
    };
    const claim = bookings.claimLateRefund.bind(bookings);
    jest.spyOn(bookings, 'claimLateRefund').mockImplementationOnce(async (paymentId) => {
      await model<Inventory>(Inventory.name).updateOne(order.seat, { booked: capacity - 2 });
      await pay(order);
      return claim(paymentId);
    });

    await pay(order);

    expect(await stateOf(order)).toMatchObject({ order: 'confirmed', payment: 'paid' });
    expect(mockStripe.refunds).toHaveLength(0);
  });
});

describe('B31a: when the money arrived', () => {
  const paidAtOf = async (order: Booked) =>
    (await model<Payment>(Payment.name).findOne({ orderId: order.id }).lean())?.paidAt;

  it('is written with the payment, once, however often Stripe tells us', async () => {
    const order = await newOrder();
    expect(await paidAtOf(order)).toBeUndefined();

    await pay(order);
    const first = await paidAtOf(order);
    await pay(order);
    await send('payment_intent.succeeded', { id: order.intent });

    expect(first).toBeInstanceOf(Date);
    expect(await paidAtOf(order)).toEqual(first);
  });

  it('is the arrival of a late payment, kept when its refund is retried', async () => {
    const order = await newOrder();
    await cancel(order);
    mockStripe.shouldFailRefund = true;
    await pay(order);
    const arrived = await paidAtOf(order);
    mockStripe.shouldFailRefund = false;
    await pay(order);

    expect(arrived).toBeInstanceOf(Date);
    expect(await paidAtOf(order)).toEqual(arrived);
  });
});

describe('Refunds ask Stripe first', () => {
  it('T10 a refund Stripe made but never answered is not sent twice', async () => {
    const order = await newOrder();
    await pay(order);
    mockStripe.shouldLoseAnswer = true;
    expect((await cancel(order)).status).toBe(409);
    mockStripe.shouldLoseAnswer = false;
    // Past the settle delay: an unlisted refund is only then taken as not sent.
    await model<Refund>(Refund.name).collection.updateMany(
      { orderId: order.id },
      { $set: { updatedAt: new Date(Date.now() - 3 * 60_000) } },
    );
    expect((await cancel(order)).status).toBe(201);
    expect(mockStripe.refunds).toHaveLength(1);
    expect((await stateOf(order)).order).toBe('refunded');
  });

  it('T11 a refund Stripe reports as failed is sent again', async () => {
    const order = await newOrder();
    await pay(order);
    mockStripe.refunds.push({ intent: order.intent, amount: 89900, status: 'failed' });
    await cancel(order);
    expect(mockStripe.refunds.filter((refund) => refund.status === 'succeeded')).toHaveLength(1);
  });
});

/** The same cart checks out a second time, leaving the first order behind. */
async function checkOutAgain(order: Booked) {
  const start = await order.browser.post('/checkout/start', {
    ...contact(order.email),
    locale: 'en',
  });
  expect(start.status).toBe(201);
  const id: string = start.body.orderId;
  const payment = await model<Payment>(Payment.name).findOne({ orderId: id }).lean();
  return { ...order, id, session: payment!.providerRef, intent: `${order.intent}_again` };
}

describe('A replaced checkout cannot be paid', () => {
  it('T12 the older order is refunded and only the new one is confirmed', async () => {
    const first = await newOrder();
    const second = await checkOutAgain(first);
    expect(mockStripe.expired).toContain(first.session);
    await pay(first);
    await pay(second);
    expect(mockStripe.refunds.map((refund) => refund.intent)).toEqual([first.intent]);
    expect(await stateOf(first)).toMatchObject({ order: 'failed', payment: 'refunded' });
    expect(await stateOf(second)).toMatchObject({ order: 'confirmed', payment: 'paid' });
  });

  it('T13 an order that had already expired is replaced too', async () => {
    const first = await newOrder();
    await expire(first);
    await checkOutAgain(first);
    await pay(first);
    expect(mockStripe.refunds).toHaveLength(1);
    expect(await stateOf(first)).toMatchObject({ order: 'failed', vouchers: 0 });
  });
});

describe('A checkout the guest already paid', () => {
  it('T15 is not replaced, so its late webhook confirms it', async () => {
    const first = await newOrder();
    mockStripe.paid.add(first.session);
    await checkOutAgain(first);
    await pay(first);
    expect(mockStripe.refunds).toHaveLength(0);
    expect(await stateOf(first)).toMatchObject({ order: 'confirmed', payment: 'paid' });
  });

  it('T16 is replaced when Stripe cannot say whether it was paid', async () => {
    const first = await newOrder();
    mockStripe.paid.add(first.session);
    mockStripe.isRetrieveDown = true;
    await checkOutAgain(first);
    await pay(first);
    expect(mockStripe.refunds).toHaveLength(1);
    expect(await stateOf(first)).toMatchObject({ order: 'failed', payment: 'refunded' });
  });
});

describe('A confirmation leaves the rest of the cart', () => {
  it('T14 removes only what was bought', async () => {
    const order = await newOrder();
    const added = { ...order.item, date: freshDate() };
    expect((await order.browser.post('/cart/items', added)).status).toBe(201);
    await pay(order);
    const cart = await order.browser.get('/cart');
    expect(cart.body.items.map((item: { date: string }) => item.date)).toEqual([added.date]);
  });
});

describe('D5: a code that pays for everything needs no card', () => {
  async function freeOrder(email: string) {
    await model<Promo>(Promo.name).updateOne(
      { code: 'ALLFREE' },
      { $setOnInsert: { type: 'percent', value: 100, usageLimit: 10 } },
      { upsert: true },
    );
    const browser = new Client(t.base);
    const item = {
      productId: product.id,
      variantId: product.variants[0].id,
      date: freshDate(),
      slot: '08:00',
      pax: { adult: 2, child: 0, infant: 0 },
      addons: [],
    };
    expect((await browser.post('/cart/items', item)).status).toBe(201);
    expect((await browser.post('/cart/promo', { code: 'ALLFREE' })).status).toBe(201);
    return browser.post('/checkout/start', contact(email));
  }
  const lookup = (email: string, reference: string) =>
    new Client(t.base).get(`/orders/lookup?email=${email}&reference=${reference}`);

  it('confirms at once with vouchers, without asking Stripe for a page', async () => {
    const before = mockStripe.sessions;

    const start = await freeOrder('free@example.com');

    expect(start.status).toBe(201);
    expect(start.body).toMatchObject({ status: 'confirmed', totals: { totalMinor: 0 } });
    expect(start.body.payment).toMatchObject({ provider: 'free', checkoutUrl: null });
    expect(mockStripe.sessions).toBe(before);
    const order = await lookup('free@example.com', start.body.reference);
    expect(order.body).toMatchObject({ status: 'confirmed', paymentMode: 'online' });
    expect(order.body.vouchers).toHaveLength(1);
    const payment = await model<Payment>(Payment.name).findById(start.body.payment.id).lean();
    expect(payment).toMatchObject({ provider: 'free', status: 'paid', amountMinor: 0 });
    expect((await model<Promo>(Promo.name).findOne({ code: 'ALLFREE' }).lean())!.usedCount).toBe(1);
  });

  it('is cancelled without a refund', async () => {
    const start = await freeOrder('undo@example.com');

    const cancelled = await new Client(t.base).post(`/orders/${start.body.orderId}/cancel`, {
      email: 'undo@example.com',
    });

    expect(cancelled.body).toMatchObject({ status: 'cancelled', refundMinor: 0 });
    expect(mockStripe.refundCalls).toBe(0);
  });
});
