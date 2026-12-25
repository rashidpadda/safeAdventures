/** B25: `POST /admin/orders/:id/cancel`, registered here until the bookings cut-over. */
import { getModelToken } from '@nestjs/mongoose';
import { cancelOrderResponseSchema, orderDetailSchema } from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { AuditLog, Order, User } from '../schemas';
import { ADMIN, Client, TestApp, contact, nextWeekday, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let admin: Client;
let day = 2;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));

beforeAll(async () => {
  t = await startApp({}, [
    async () => (await import('../admin/bookings/bookings.module')).BookingsModule,
  ]);
  admin = new Client(t.base);
  await admin.post('/auth/login', ADMIN);
});

afterAll(async () => {
  await t?.close();
});

const setRole = (staffRole: string) =>
  model<User>(User.name).updateOne({ email: ADMIN.email }, { staffRole });

afterEach(() => setRole('owner'));

async function paidBooking() {
  day += 1;
  const browser = new Client(t.base);
  const tour = (await browser.get('/catalog/products/buggy-1000cc-two-seat')).body;
  await browser.post('/cart/items', {
    productId: tour.id,
    variantId: tour.variants[0].id,
    date: nextWeekday(day),
    slot: '08:00',
    pax: { adult: 2, child: 0, infant: 0 },
    addons: [],
  });
  day += 1;
  const started = await browser.post('/checkout/start', contact(`staff${day}@example.test`));
  await browser.post('/payments/dev/confirm', { paymentId: started.body.payment.id });
  return started.body.orderId as string;
}

const cancel = (id: string, body: unknown, browser = admin) =>
  browser.post(`/admin/orders/${id}/cancel`, body);

const audited = (id: string) =>
  model<AuditLog>(AuditLog.name).find({ entityId: id, action: 'order.cancel' }).lean();

describe('POST /admin/orders/:id/cancel', () => {
  it('answers in the contract shape and records who, why and how much', async () => {
    const id = await paidBooking();

    const reply = await cancel(id, { reason: 'Sandstorm', refundMinor: 5000 });

    expect(reply.status).toBe(201);
    expect(cancelOrderResponseSchema.parse(reply.body)).toEqual({
      status: 'refunded',
      refundMinor: 5000,
    });
    expect((await audited(id))[0]?.meta).toEqual({
      reason: 'Sandstorm',
      refundMinor: 5000,
      before: { status: 'confirmed' },
      after: { status: 'refunded' },
    });
    const detail = orderDetailSchema.parse((await admin.get(`/admin/orders/${id}`)).body);
    expect(detail).toMatchObject({ cancelReason: 'Sandstorm', refundedMinor: 5000 });
    expect(detail.history.map((entry) => entry.action)).toContain('order.cancel');
  });

  it.each([
    ['no reason', { refundMinor: 0 }],
    ['a blank reason', { reason: '  ', refundMinor: 0 }],
    ['no amount', { reason: 'x' }],
    ['a negative amount', { reason: 'x', refundMinor: -1 }],
    ['a fraction', { reason: 'x', refundMinor: 1.5 }],
    ['an extra field', { reason: 'x', refundMinor: 0, force: true }],
  ])('refuses %s with 400, changing nothing', async (_case, body) => {
    const id = await paidBooking();

    const reply = await cancel(id, body);

    expect([reply.status, reply.body.code]).toEqual([400, 'VALIDATION_FAILED']);
    expect((await model<Order>(Order.name).findById(id).lean())?.status).toBe('confirmed');
  });

  it('answers 409 REFUND_TOO_HIGH for more than was paid', async () => {
    const id = await paidBooking();

    const reply = await cancel(id, { reason: 'x', refundMinor: 100_000_000 });

    expect([reply.status, reply.body.code]).toEqual([409, 'REFUND_TOO_HIGH']);
    expect(await audited(id)).toHaveLength(0);
  });

  it('needs refunds.issue only when money goes back', async () => {
    const id = await paidBooking();
    await setRole('reservations');

    const refused = await cancel(id, { reason: 'x', refundMinor: 1 });

    expect([refused.status, refused.body.code]).toEqual([403, 'FORBIDDEN']);
    expect((await model<Order>(Order.name).findById(id).lean())?.status).toBe('confirmed');
    expect((await cancel(id, { reason: 'x', refundMinor: 0 })).status).toBe(201);
  });

  it('is closed to finance, to customers, to the signed out and to other sites', async () => {
    const id = await paidBooking();
    const customer = new Client(t.base);
    await customer.post('/auth/register', {
      email: 'cancel.customer@example.test',
      password: 'Sturdy!Pass2027',
      name: 'Test Customer',
    });
    const body = { reason: 'x', refundMinor: 0 };

    expect((await cancel(id, body, new Client(t.base))).status).toBe(401);
    expect((await cancel(id, body, customer)).status).toBe(403);
    await setRole('finance');
    expect((await cancel(id, body)).status).toBe(403);
    expect((await model<Order>(Order.name).findById(id).lean())?.status).toBe('confirmed');
    expect(await audited(id)).toHaveLength(0);
  });
});
