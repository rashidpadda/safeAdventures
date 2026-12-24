/** P1 (one cancel per order) and P1b (late payment). Real replica set, Stripe mocked. */
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { BookingService } from '../commerce/booking.service';
import { Hold, Inventory, Order, Payment, Voucher } from '../schemas';
import { Client, TestApp, contact, nextWeekday, startApp } from './harness';

const mockStripe = {
  refunds: [] as { key?: string; intent: string; amount: number }[],
  shouldFailRefund: false,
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
      },
    };
    refunds = {
      create: async (
        params: { payment_intent: string; amount: number },
        options?: { idempotencyKey?: string },
      ) => {
        await new Promise((done) => setTimeout(done, 100));
        if (mockStripe.shouldFailRefund) throw new Error('Stripe is unavailable');
        // Stripe answers a repeated key with the first refund.
        const key = options?.idempotencyKey;
        if (!key || !mockStripe.refunds.some((refund) => refund.key === key)) {
          mockStripe.refunds.push({ key, intent: params.payment_intent, amount: params.amount });
        }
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
  mockStripe.shouldFailRefund = false;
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
  return { id, email, seat, session: payment!.providerRef, intent: `pi_${number}` };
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
    const service = t.app.get(BookingService) as unknown as {
      failOrder(...args: string[]): Promise<unknown>;
    };
    const original = service.failOrder.bind(service);
    jest.spyOn(service, 'failOrder').mockImplementationOnce(async (...args) => {
      await pay(order);
      return original(...args);
    });
    await cancel(order);
    expect(mockStripe.refunds).toHaveLength(1);
    expect((await stateOf(order)).order).toBe('refunded');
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
