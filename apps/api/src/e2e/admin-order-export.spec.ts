/** B27: the bookings CSV. */
import { getModelToken } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { AuditLog, Order, User } from '../schemas';
import { ADMIN, Client, TestApp, contact, nextWeekday, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let admin: Client;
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
  const guest = contact('export@example.test');
  guest.contact.name = '=ضيف Test';
  await browser.post('/checkout/start', guest);
});

afterAll(async () => {
  await t?.close();
});

afterEach(() => model<User>(User.name).updateOne({ email: ADMIN.email }, { staffRole: 'owner' }));

const exported = (query = '', browser = admin) => browser.get(`/admin/orders/export.csv${query}`);
const linesOf = (csv: Buffer) => csv.toString('utf8').trim().split('\r\n');

describe('GET /admin/orders/export.csv', () => {
  it('answers a file with a byte order mark, non-Latin names and no formulas', async () => {
    const reply = await exported();

    expect(reply.status).toBe(200);
    expect(reply.headers.get('content-type')).toContain('text/csv');
    expect(reply.headers.get('content-disposition')).toMatch(/attachment; filename="bookings-/);
    expect([...reply.raw.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(linesOf(reply.raw)).toHaveLength(2);
    expect(linesOf(reply.raw)[1]).toContain(`"'=ضيف Test"`);
  });

  it('applies the list’s filters and records the export without the search text', async () => {
    const reply = await exported('?tab=pending&q=secretname');

    expect(linesOf(reply.raw)).toHaveLength(1);
    const audit = await model<AuditLog>(AuditLog.name)
      .findOne({ action: 'order.export' })
      .sort({ _id: -1 })
      .lean();
    expect(audit?.meta).toMatchObject({ rows: 0, tab: 'pending', isSearch: true });
    expect(JSON.stringify(audit)).not.toContain('secretname');
  });

  it.each(['?page=2', '?tab=everything', '?pageSize=5'])('refuses %s with 400', async (query) => {
    expect((await exported(query)).status).toBe(400);
  });

  it('refuses more than 10 000 rows instead of cutting the file short', async () => {
    const orders = model<Order>(Order.name);
    const extra = Array.from({ length: 10_000 }, () => ({
      _id: new Types.ObjectId(),
      reference: `SA-BULK-${new Types.ObjectId()}`,
      status: 'failed',
      source: 'web',
      items: [],
      contact: { name: 'x' },
      totals: { totalMinor: 0 },
      createdAt: new Date(),
    }));
    await orders.collection.insertMany(extra);

    const reply = await exported();
    await orders.deleteMany({ reference: /^SA-BULK/ });

    expect([reply.status, reply.body.code]).toEqual([422, 'EXPORT_TOO_LARGE']);
    // An error must not be saved as the file.
    expect(reply.headers.get('content-type')).toContain('application/json');
  });

  it('is closed to the signed out and to customers', async () => {
    const customer = new Client(t.base);
    await customer.post('/auth/register', {
      email: 'export.customer@example.test',
      password: 'Sturdy!Pass2027',
      name: 'Test Customer',
    });

    expect((await exported('', new Client(t.base))).status).toBe(401);
    expect((await exported('', customer)).status).toBe(403);
  });
});
