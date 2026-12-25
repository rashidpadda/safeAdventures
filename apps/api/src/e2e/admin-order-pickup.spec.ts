/** B26: a change of pickup and requests, on the version of the booking the screen read. */
import { getModelToken } from '@nestjs/mongoose';
import { orderDetailSchema, pickupResponseSchema } from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { AuditLog, Order, User } from '../schemas';
import { ADMIN, Client, TestApp, contact, nextWeekday, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let admin: Client;
let id: string;
let bookedWithSpaces: string;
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
  id = (await browser.post('/checkout/start', contact('pickup@example.test'))).body.orderId;
  const second = new Client(t.base);
  await second.post('/cart/items', {
    productId: tour.id,
    variantId: tour.variants[0].id,
    date: nextWeekday(4),
    slot: '08:00',
    pax: { adult: 2, child: 0, infant: 0 },
    addons: [],
  });
  const spaced = { ...contact('spaced@example.test'), pickup: '  Marina Gate  ' };
  bookedWithSpaces = (await second.post('/checkout/start', spaced)).body.orderId;
});

afterAll(async () => {
  await t?.close();
});

afterEach(() => model<User>(User.name).updateOne({ email: ADMIN.email }, { staffRole: 'owner' }));

const change = (orderId: string, body: unknown, browser = admin) =>
  browser.patch(`/admin/orders/${orderId}/pickup`, body);

const versionNow = async () =>
  orderDetailSchema.parse((await admin.get(`/admin/orders/${id}`)).body).updatedAt;

const stored = async () => (await model<Order>(Order.name).findById(id).lean())!;

const audits = () => model<AuditLog>(AuditLog.name).find({ action: 'order.pickup' }).lean();

describe('pickup at checkout', () => {
  it('is stored without the spaces around it', async () => {
    const order = await model<Order>(Order.name).findById(bookedWithSpaces).lean();

    expect(order?.pickup).toBe('Marina Gate');
  });
});

describe('PATCH /admin/orders/:id/pickup', () => {
  it('saves, answers with the new version and records before and after', async () => {
    const updatedAt = await versionNow();

    const reply = await change(id, { pickup: ' Marina Hotel ', requests: 'Child seat', updatedAt });

    expect(reply.status).toBe(200);
    const answer = pickupResponseSchema.parse(reply.body);
    expect(answer).toMatchObject({ pickup: 'Marina Hotel', requests: 'Child seat' });
    expect(answer.updatedAt).not.toBe(updatedAt);
    expect(answer.updatedAt).toBe(await versionNow());
    expect((await audits()).at(-1)?.meta).toEqual({
      before: { pickup: '', requests: '' },
      after: { pickup: 'Marina Hotel', requests: 'Child seat' },
    });
  });

  it('refuses a stale version with 409, overwriting and recording nothing', async () => {
    const updatedAt = await versionNow();
    await change(id, { pickup: 'First', requests: '', updatedAt });
    const recorded = (await audits()).length;

    const reply = await change(id, { pickup: 'Second', requests: '', updatedAt });

    expect([reply.status, reply.body.code]).toEqual([409, 'VERSION_CONFLICT']);
    expect((await stored()).pickup).toBe('First');
    expect(await audits()).toHaveLength(recorded);
  });

  it('lets one of two changes made on the same version through', async () => {
    const updatedAt = await versionNow();

    const replies = await Promise.all(
      ['One', 'Two'].map((pickup) => change(id, { pickup, requests: '', updatedAt })),
    );

    expect(replies.map((reply) => reply.status).sort()).toEqual([200, 409]);
  });

  it.each([{}, { pickup: 'x', requests: '' }, { pickup: 'x'.repeat(201), requests: '' }])(
    'refuses %p with 400',
    async (body) => {
      expect((await change(id, body)).status).toBe(400);
    },
  );

  it('answers 404 for a booking that does not exist', async () => {
    const body = { pickup: '', requests: '', updatedAt: await versionNow() };

    for (const missing of ['64b000000000000000000001', 'not-an-id']) {
      expect((await change(missing, body)).status).toBe(404);
    }
  });

  it('is closed to finance and to the signed out, changing nothing', async () => {
    const updatedAt = await versionNow();
    const before = await stored();
    const body = { pickup: 'Elsewhere', requests: '', updatedAt };

    expect((await change(id, body, new Client(t.base))).status).toBe(401);
    await model<User>(User.name).updateOne({ email: ADMIN.email }, { staffRole: 'finance' });
    expect((await change(id, body)).status).toBe(403);
    expect((await stored()).pickup).toBe(before.pickup);
  });
});
