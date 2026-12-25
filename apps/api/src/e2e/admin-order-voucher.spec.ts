/** B27: send a booking's vouchers again. */
import { getModelToken } from '@nestjs/mongoose';
import { resendVoucherResponseSchema } from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { AuditLog, Order, User } from '../schemas';
import { ADMIN, Client, TestApp, contact, nextWeekday, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let admin: Client;
let id: string;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));

beforeAll(async () => {
  t = await startApp({ PAYMENT_PROVIDER: 'pay_on_arrival' }, [
    async () => (await import('../admin/bookings/bookings.module')).BookingsModule,
  ]);
  admin = new Client(t.base);
  await admin.post('/auth/login', ADMIN);
  const browser = new Client(t.base);
  const tour = (await browser.get('/catalog/products/buggy-1000cc-two-seat')).body;
  await browser.post('/cart/items', {
    productId: tour.id,
    variantId: tour.variants[0].id,
    date: nextWeekday(3),
    slot: '08:00',
    pax: { adult: 2, child: 0, infant: 0 },
    addons: [],
  });
  id = (await browser.post('/checkout/start', contact('voucher@example.test'))).body.orderId;
});

afterAll(async () => {
  await t?.close();
});

afterEach(async () => {
  t.mail.isDelivering = true;
  await model<User>(User.name).updateOne({ email: ADMIN.email }, { staffRole: 'owner' });
  await model<Order>(Order.name).updateOne({ _id: id }, { status: 'confirmed' });
});

const resend = (orderId: string, browser = admin) =>
  browser.post(`/admin/orders/${orderId}/voucher/resend`, {});

const audits = () => model<AuditLog>(AuditLog.name).find({ action: 'order.voucher' }).lean();

describe('POST /admin/orders/:id/voucher/resend', () => {
  it('sends the confirmation again to the guest, and records it', async () => {
    const before = t.mail.sent.length;

    const reply = await resend(id);

    expect(reply.status).toBe(201);
    expect(resendVoucherResponseSchema.parse(reply.body)).toEqual({ sent: true });
    expect(t.mail.sent).toHaveLength(before + 1);
    expect(t.mail.sent.at(-1)).toMatchObject({ to: 'voucher@example.test' });
    expect(t.mail.sent.at(-1)?.lines.join()).toMatch(/Voucher /);
    expect(t.mail.sent.at(-1)?.total).toMatch(/^Total to pay on the day/);
    expect((await audits()).at(-1)).toMatchObject({ entityId: id, meta: { sent: true } });
  });

  it('says when the mail could not be sent', async () => {
    t.mail.isDelivering = false;

    expect((await resend(id)).body).toEqual({ sent: false });
    expect((await audits()).at(-1)?.meta).toEqual({ sent: false });
  });

  it('sends nothing for a booking that is no longer on', async () => {
    await model<Order>(Order.name).updateOne({ _id: id }, { status: 'cancelled' });
    const before = t.mail.sent.length;

    const reply = await resend(id);

    expect([reply.status, reply.body.code]).toEqual([409, 'NO_VOUCHER']);
    expect(t.mail.sent).toHaveLength(before);
  });

  it('answers 404 for a booking that does not exist', async () => {
    for (const missing of ['64b000000000000000000001', 'not-an-id']) {
      expect((await resend(missing)).status).toBe(404);
    }
  });

  it('is closed to finance and to the signed out, sending nothing', async () => {
    const before = t.mail.sent.length;

    expect((await resend(id, new Client(t.base))).status).toBe(401);
    await model<User>(User.name).updateOne({ email: ADMIN.email }, { staffRole: 'finance' });
    expect((await resend(id)).status).toBe(403);
    expect(t.mail.sent).toHaveLength(before);
  });
});
