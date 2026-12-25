/** B26: a staff note on a booking. */
import { getModelToken } from '@nestjs/mongoose';
import { orderDetailSchema, orderNoteResponseSchema } from '@safeadventures/shared';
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
  id = (await browser.post('/checkout/start', contact('note@example.test'))).body.orderId;
});

afterAll(async () => {
  await t?.close();
});

afterEach(() => model<User>(User.name).updateOne({ email: ADMIN.email }, { staffRole: 'owner' }));

const note = (orderId: string, body: unknown, browser = admin) =>
  browser.post(`/admin/orders/${orderId}/notes`, body);

const storedNotes = async () => (await model<Order>(Order.name).findById(id).lean())!.notes;

describe('POST /admin/orders/:id/notes', () => {
  it('adds the note with its author, and records that a note was added', async () => {
    const reply = await note(id, { text: '  Called the guest  ' });

    expect(reply.status).toBe(201);
    expect(orderNoteResponseSchema.parse(reply.body)).toEqual({ ok: true });
    const detail = orderDetailSchema.parse((await admin.get(`/admin/orders/${id}`)).body);
    expect(detail.notes.at(-1)).toMatchObject({ text: 'Called the guest', author: ADMIN.email });
    expect(detail.history[0]?.action).toBe('order.note');
    const audit = await model<AuditLog>(AuditLog.name).findOne({ action: 'order.note' }).lean();
    expect(JSON.stringify(audit)).not.toContain('Called');
  });

  it.each([{}, { text: '   ' }, { text: 'x'.repeat(501) }, { text: 'x', author: 'boss' }])(
    'refuses %p with 400',
    async (body) => {
      const before = await storedNotes();

      expect((await note(id, body)).status).toBe(400);
      expect(await storedNotes()).toEqual(before);
    },
  );

  it('answers 404 for a booking that does not exist, recording nothing', async () => {
    const audits = await model<AuditLog>(AuditLog.name).countDocuments();

    for (const missing of ['64b000000000000000000001', 'not-an-id']) {
      expect((await note(missing, { text: 'x' })).status).toBe(404);
    }
    expect(await model<AuditLog>(AuditLog.name).countDocuments()).toBe(audits);
  });

  it('is closed to finance and to the signed out, changing nothing', async () => {
    const before = await storedNotes();

    expect((await note(id, { text: 'x' }, new Client(t.base))).status).toBe(401);
    await model<User>(User.name).updateOne({ email: ADMIN.email }, { staffRole: 'finance' });
    expect((await note(id, { text: 'x' })).status).toBe(403);
    expect(await storedNotes()).toEqual(before);
  });
});
