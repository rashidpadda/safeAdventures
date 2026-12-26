/** B57: part of a payment given back; the booking stays. Real replica set, Stripe mocked. */
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import {
  orderDetailSchema,
  paymentListSchema,
  refundResponseSchema,
  type StaffRole,
} from '@safeadventures/shared';
import { randomUUID } from 'crypto';
import type { Model } from 'mongoose';
import { AuditLog, Order, Payment, Refund, User } from '../schemas';
import { ADMIN, Client, TestApp, contact, nextWeekday, startApp } from './harness';

interface Sent {
  payment_intent: string;
  amount: number;
  status: string;
  metadata: { ledgerId: string };
}
const mockStripe = {
  refunds: [] as Sent[],
  isDown: false,
  /** No answer, and nothing on Stripe's list yet: it may still be working on it. */
  isTimingOut: false,
  /** Stripe takes the money and the answer is lost on the way back. */
  isAnswerLost: false,
  isListDown: false,
  onList: null as null | (() => Promise<unknown>),
  sessions: 0,
  events: 0,
};
jest.mock('stripe', () => ({
  __esModule: true,
  default: class {
    checkout = {
      sessions: {
        create: async () => ({ id: `cs_${(mockStripe.sessions += 1)}`, url: 'https://pay.test' }),
        expire: async () => undefined,
      },
    };
    refunds = {
      list: async ({ payment_intent }: { payment_intent: string }) => {
        if (mockStripe.isListDown) throw new Error('Stripe is unavailable');
        await mockStripe.onList?.();
        const data = mockStripe.refunds.filter((entry) => entry.payment_intent === payment_intent);
        return { data, has_more: false };
      },
      create: async (params: Omit<Sent, 'status'>) => {
        await new Promise((done) => setTimeout(done, 50));
        // A clean refusal: Stripe answered, and nothing was done.
        if (mockStripe.isDown) throw Object.assign(new Error('Refused'), { statusCode: 400 });
        if (mockStripe.isTimingOut) throw new Error('Request timed out');
        mockStripe.refunds.push({ ...params, status: 'succeeded' });
        if (mockStripe.isAnswerLost) throw new Error('Connection reset');
        return { id: 're_test' };
      },
    };
    webhooks = { constructEvent: (raw: Buffer) => JSON.parse(raw.toString()) };
  },
}));

jest.setTimeout(120_000);

let t: TestApp;
let admin: Client;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));

beforeAll(async () => {
  t = await startApp(
    { PAYMENT_PROVIDER: 'stripe', STRIPE_SECRET_KEY: 'sk_test_mock', STRIPE_WEBHOOK_SECRET: 'w' },
    [
      async () => (await import('../admin/payments/payments.module')).PaymentsModule,
      async () => (await import('../admin/bookings/bookings.module')).BookingsModule,
    ],
  );
  admin = new Client(t.base);
  await admin.post('/auth/login', ADMIN);
});

afterAll(async () => {
  await t?.close();
});

beforeEach(() => {
  mockStripe.refunds.length = 0;
  mockStripe.isDown = false;
  mockStripe.isTimingOut = false;
  mockStripe.isAnswerLost = false;
  mockStripe.isListDown = false;
  mockStripe.onList = null;
});

let orders_made = 0;
/** A checked-out order on a day of its own, not yet paid. */
async function newOrder() {
  orders_made += 1;
  const guest = new Client(t.base);
  const tour = (await guest.get('/catalog/products/buggy-1000cc-two-seat')).body;
  const date = new Date(`${nextWeekday(2)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + orders_made);
  await guest.post('/cart/items', {
    productId: tour.id,
    variantId: tour.variants[0].id,
    date: date.toISOString().slice(0, 10),
    slot: '08:00',
    pax: { adult: 2, child: 0, infant: 0 },
    addons: [],
  });
  const email = `refund${orders_made}@example.test`;
  const start = await guest.post('/checkout/start', contact(email));
  expect(start.status).toBe(201);
  const id = start.body.orderId as string;
  return { id, email, total: start.body.totals.totalMinor as number };
}

async function paidOrder() {
  const order = await newOrder();
  const payment = await model<Payment>(Payment.name).findOne({ orderId: order.id }).lean();
  mockStripe.events += 1;
  const event = {
    id: `evt_${mockStripe.events}`,
    type: 'checkout.session.completed',
    data: {
      object: {
        id: payment!.providerRef,
        payment_status: 'paid',
        payment_intent: `pi_${mockStripe.events}`,
      },
    },
  };
  await fetch(`${t.base}/payments/webhook/stripe`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'stripe-signature': 'mock' },
    body: JSON.stringify(event),
  });
  return order;
}

const ask = (amountMinor: number, change: object = {}) => ({
  amountMinor,
  reason: 'Late pickup',
  idempotencyKey: randomUUID(),
  ...change,
});
const refund = (orderId: string, body: object, browser = admin) =>
  browser.post(`/admin/orders/${orderId}/refunds`, body);
const stored = async (orderId: string) => {
  const order = await model<Order>(Order.name).findById(orderId).lean();
  return { status: order!.status, refunded: order!.refundedMinor };
};
const sentMinor = () => mockStripe.refunds.reduce((sum, entry) => sum + entry.amount, 0);

async function staff(staffRole: StaffRole) {
  const user = await model<User>(User.name).create({
    email: `${staffRole}-refunds@example.test`,
    name: `Test ${staffRole}`,
    passwordHash: 'unused',
    role: 'admin',
    staffRole,
  });
  const browser = new Client(t.base);
  const claims = { sub: user.id, role: 'admin', email: user.email };
  const secret = process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret-change-me';
  browser.cookies.set('sa_access', t.app.get(JwtService).sign(claims, { secret }));
  return browser;
}

describe('POST /admin/orders/:id/refunds', () => {
  it('gives part back, leaves the booking active and records it', async () => {
    const order = await paidOrder();

    const reply = await refund(order.id, ask(1000));

    expect(reply.status).toBe(201);
    expect(refundResponseSchema.parse(reply.body)).toEqual({
      refundedMinor: 1000,
      paymentState: 'partially_refunded',
    });
    expect(await stored(order.id)).toEqual({ status: 'confirmed', refunded: 1000 });
    expect(sentMinor()).toBe(1000);
    const audit = await model<AuditLog>(AuditLog.name).findOne({ entityId: order.id }).lean();
    expect(audit).toMatchObject({ action: 'order.refund', meta: { amountMinor: 1000 } });
  });

  it('refunds once however often the same request is repeated, also when all goes back', async () => {
    const order = await paidOrder();
    const body = ask(order.total);

    const first = await refund(order.id, body);
    const again = await refund(order.id, body);

    expect([first.status, again.status]).toEqual([201, 201]);
    expect(again.body).toEqual({ refundedMinor: order.total, paymentState: 'refunded' });
    expect(sentMinor()).toBe(order.total);
  });

  it('never gives back more than was paid', async () => {
    const order = await paidOrder();
    await refund(order.id, ask(1000));

    const over = await refund(order.id, ask(order.total - 999));
    const parallel = await Promise.all([
      refund(order.id, ask(order.total - 1000)),
      refund(order.id, ask(order.total - 1000)),
    ]);

    expect([over.status, over.body.code]).toEqual([409, 'OVER_REFUNDABLE']);
    expect(parallel.filter((reply) => reply.status === 201)).toHaveLength(1);
    expect(sentMinor()).toBe(order.total);
  });

  it('gives back no more than was paid while the guest cancels', async () => {
    const order = await paidOrder();

    await Promise.all([
      refund(order.id, ask(1000)),
      new Client(t.base).post(`/orders/${order.id}/cancel`, { email: order.email }),
    ]);

    const after = await stored(order.id);
    expect(after.refunded).toBe(sentMinor());
    expect(after.refunded).toBeLessThanOrEqual(order.total);
  });

  it('records nothing when Stripe does not send it, and the same request then works', async () => {
    const order = await paidOrder();
    const body = ask(1000);
    mockStripe.isDown = true;

    const failed = await refund(order.id, body);
    mockStripe.isDown = false;

    expect([failed.status, failed.body.code]).toEqual([409, 'PROVIDER_FAILED']);
    expect(await stored(order.id)).toEqual({ status: 'confirmed', refunded: 0 });
    expect((await refund(order.id, body)).status).toBe(201);
    expect(sentMinor()).toBe(1000);
  });

  it('refunds nothing on money never taken', async () => {
    const order = await newOrder();
    await model<Payment>(Payment.name).updateOne(
      { orderId: order.id },
      { status: 'due', provider: 'pay_on_arrival' },
    );

    const reply = await refund(order.id, ask(100));

    expect([reply.status, reply.body.code]).toEqual([409, 'OVER_REFUNDABLE']);
    expect(await model<Refund>(Refund.name).countDocuments({ orderId: order.id })).toBe(0);
  });

  it('needs refunds.issue, an order that exists and a whole request', async () => {
    const order = await paidOrder();
    const reservations = await staff('reservations');

    expect((await refund(order.id, ask(100), reservations)).status).toBe(403);
    expect((await refund('000000000000000000000000', ask(100))).status).toBe(404);
    expect((await refund('nonsense', ask(100))).status).toBe(404);
    expect((await refund(order.id, ask(0))).status).toBe(400);
    expect((await refund(order.id, ask(100, { reason: '' }))).status).toBe(400);
    expect(sentMinor()).toBe(0);
  });
});

describe('money Stripe took without saying so', () => {
  /** AED 3.00 leaves Stripe; neither the answer nor the list comes back. */
  async function lostRefund() {
    const order = await paidOrder();
    const body = ask(300);
    mockStripe.isAnswerLost = true;
    mockStripe.onList = async () => {
      // The list works until the money has gone.
      if (mockStripe.refunds.length > 0) throw new Error('Stripe is unavailable');
    };
    const reply = await refund(order.id, body);
    expect([reply.status, reply.body.code]).toEqual([502, 'PROVIDER_UNCONFIRMED']);
    mockStripe.isAnswerLost = false;
    mockStripe.onList = null;
    return { order, body };
  }
  const entries = async (orderId: string) =>
    (await model<Refund>(Refund.name).find({ orderId }).sort({ _id: 1 }).lean()).map((row) => [
      row.amountMinor,
      row.status,
    ]);

  it('shows as pending on the list and the booking, and cannot be refunded again', async () => {
    const { order } = await lostRefund();

    const list = paymentListSchema.parse((await admin.get('/admin/payments?pageSize=100')).body);
    const detail = orderDetailSchema.parse((await admin.get(`/admin/orders/${order.id}`)).body);

    expect(list.items.find((row) => row.orderId === order.id)).toMatchObject({
      pendingRefundMinor: 300,
      refundableMinor: order.total - 300,
    });
    expect(detail).toMatchObject({ pendingRefundMinor: 300, refundedMinor: 0 });
  });

  it('is recorded in the background, without anyone trying again', async () => {
    const { order } = await lostRefund();
    const { PendingRefundScheduler } = await import('../commerce/pending-refund.scheduler');
    const scheduler = t.app.get(PendingRefundScheduler);

    await scheduler.settleOnce();
    const young = await entries(order.id);
    await model<Refund>(Refund.name).collection.updateMany(
      { orderId: order.id },
      { $set: { updatedAt: new Date(Date.now() - 10 * 60_000) } },
    );
    await scheduler.settleOnce();

    expect(young).toEqual([[300, 'pending']]);
    expect(await entries(order.id)).toEqual([[300, 'succeeded']]);
    expect([sentMinor(), (await stored(order.id)).refunded]).toEqual([300, 300]);
  });

  it('is never sent again while Stripe cannot be asked', async () => {
    const { order } = await lostRefund();
    mockStripe.isListDown = true;

    const again = await refund(order.id, ask(300));

    expect([again.status, again.body.code]).toEqual([502, 'PROVIDER_UNCONFIRMED']);
    expect(sentMinor()).toBe(300);
    expect(await entries(order.id)).toEqual([[300, 'pending']]);
  });

  it('is recorded before anything else is sent, and the new request is put back to staff', async () => {
    const { order } = await lostRefund();

    const other = await refund(order.id, ask(300));

    expect([other.status, other.body.code]).toEqual([409, 'REFUND_RECONCILED']);
    expect(sentMinor()).toBe(300);
    expect(await stored(order.id)).toMatchObject({ refunded: 300 });
    expect((await refund(order.id, ask(300))).status).toBe(201);
    expect([sentMinor(), (await stored(order.id)).refunded]).toEqual([600, 600]);
  });

  it('answers the same request with what happened, sending nothing', async () => {
    const { order, body } = await lostRefund();

    const again = await refund(order.id, body);

    expect(again.status).toBe(201);
    expect(again.body.refundedMinor).toBe(300);
    expect(sentMinor()).toBe(300);
  });

  it('stops a cancel that would send it again', async () => {
    const { order } = await lostRefund();
    mockStripe.isListDown = true;

    const cancelled = await new Client(t.base).post(`/orders/${order.id}/cancel`, {
      email: order.email,
    });

    // Not a server error: the guest is asked to try again shortly.
    expect([cancelled.status, cancelled.body.code]).toEqual([409, 'REFUND_UNCONFIRMED']);
    expect(sentMinor()).toBe(300);
    mockStripe.isListDown = false;
    await new Client(t.base).post(`/orders/${order.id}/cancel`, { email: order.email });
    expect([sentMinor(), (await stored(order.id)).refunded]).toEqual([order.total, order.total]);
  });

  it('is not sent by a request whose claim was taken over', async () => {
    const order = await paidOrder();
    mockStripe.onList = () =>
      model<Order>(Order.name).updateOne({ _id: order.id }, { cancellingAt: new Date(1) });

    const reply = await refund(order.id, ask(300));

    expect([reply.status, reply.body.code]).toEqual([409, 'CANCEL_IN_PROGRESS']);
    expect(sentMinor()).toBe(0);
    expect(await entries(order.id)).toEqual([[300, 'failed']]);
  });
});

describe('a refund Stripe neither confirmed nor listed', () => {
  const statuses = async (orderId: string) =>
    (await model<Refund>(Refund.name).find({ orderId }).sort({ _id: 1 }).lean()).map(
      (row) => row.status,
    );
  const age = (orderId: string) =>
    model<Refund>(Refund.name).collection.updateMany(
      { orderId },
      { $set: { updatedAt: new Date(Date.now() - 3 * 60_000) } },
    );

  it('is written off only after Stripe has had time, and nothing is sent until then', async () => {
    const order = await paidOrder();
    const body = ask(300);
    mockStripe.isTimingOut = true;
    const first = await refund(order.id, body);
    mockStripe.isTimingOut = false;

    const soon = await refund(order.id, ask(300));

    expect([first.status, first.body.code]).toEqual([502, 'PROVIDER_UNCONFIRMED']);
    expect([soon.status, soon.body.code]).toEqual([502, 'PROVIDER_UNCONFIRMED']);
    expect([sentMinor(), await statuses(order.id)]).toEqual([0, ['pending']]);
    await age(order.id);
    expect((await refund(order.id, body)).status).toBe(201);
    expect([sentMinor(), await statuses(order.id)]).toEqual([300, ['succeeded']]);
  });

  it('is written off at once when Stripe plainly refused it', async () => {
    const order = await paidOrder();
    mockStripe.isDown = true;

    const reply = await refund(order.id, ask(300));

    expect([reply.status, reply.body.code]).toEqual([409, 'PROVIDER_FAILED']);
    expect(await statuses(order.id)).toEqual(['failed']);
  });
});
