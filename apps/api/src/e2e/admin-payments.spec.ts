/** B55, B56: the money list and its CSV. Rows are written as stored. */
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { paymentListSchema, type StaffRole } from '@safeadventures/shared';
import { Types, type Model } from 'mongoose';
import { AuditLog, Order, Payment, Refund, User } from '../schemas';
import { ADMIN, Client, TestApp, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let admin: Client;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));
/** Noon in the Gulf on a day of March 2027. */
const day = (number: number) => new Date(`2027-03-${String(number).padStart(2, '0')}T08:00:00Z`);

async function order(reference: string, name: string, refundedMinor = 0) {
  const _id = new Types.ObjectId();
  await model<Order>(Order.name).collection.insertOne({
    _id,
    reference,
    contact: { name },
    refundedMinor,
    status: 'confirmed',
    createdAt: day(1),
  });
  return String(_id);
}

async function payment(orderId: string, status: string, amountMinor: number, on: number) {
  const _id = new Types.ObjectId();
  await model<Payment>(Payment.name).collection.insertOne({
    _id,
    orderId,
    provider: status === 'due' || status === 'cancelled' ? 'pay_on_arrival' : 'stripe',
    providerRef: `ref_${_id.toString()}`,
    status,
    amountMinor,
    createdAt: day(on),
  });
  return String(_id);
}

const refund = (orderId: string, paymentId: string, amountMinor: number, status: string) =>
  model<Refund>(Refund.name).collection.insertOne({
    orderId,
    paymentId,
    amountMinor,
    status,
    idempotencyKey: `${paymentId}-${status}-${amountMinor}`,
    reason: 'Test',
    actorId: 'system',
    createdAt: day(5),
  });

beforeAll(async () => {
  t = await startApp({}, [
    async () => (await import('../admin/payments/payments.module')).PaymentsModule,
  ]);
  admin = new Client(t.base);
  await admin.post('/auth/login', ADMIN);
  const card = await order('SA-CARD0001', 'Card Guest', 2000);
  const cash = await order('SA-CASH0001', '=Cash Guest');
  const gone = await order('SA-GONE0001', 'Gone Guest');
  const paid = await payment(card, 'partially_refunded', 10_500, 2);
  await refund(card, paid, 2000, 'succeeded');
  await refund(card, paid, 999, 'failed');
  await refund(card, paid, 998, 'pending');
  await payment(cash, 'due', 21_000, 3);
  await payment(gone, 'cancelled', 5_000, 4);
});

afterAll(async () => {
  await t?.close();
});

const list = async (query = '') => {
  const reply = await admin.get(`/admin/payments${query}`);
  expect(reply.status).toBe(200);
  return paymentListSchema.parse(reply.body);
};
const rows = async (query = '') =>
  (await list(query)).items.map((row) => [row.reference, row.type, row.amountMinor]);
const totals = { collectedMinor: 10_500, refundedMinor: 2_000, dueMinor: 21_000 };

async function staff(staffRole: StaffRole) {
  const user = await model<User>(User.name).create({
    email: `${staffRole}-money@example.test`,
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

describe('GET /admin/payments', () => {
  it('lists payments and the refunds that went out, newest first', async () => {
    expect(await rows()).toEqual([
      ['SA-CARD0001', 'refund', 2000],
      ['SA-GONE0001', 'payment', 5000],
      ['SA-CASH0001', 'payment', 21_000],
      ['SA-CARD0001', 'payment', 10_500],
    ]);
  });

  it('says what can still be refunded: only money taken, less what went back', async () => {
    const { items } = await list();

    // 20.00 went back and 9.98 is still with the provider.
    expect(items.map((row) => row.refundableMinor)).toEqual([0, 0, 0, 7502]);
    expect(items.map((row) => row.pendingRefundMinor)).toEqual([0, 0, 0, 998]);
    expect(items[0]).toMatchObject({ guestName: 'Card Guest', provider: 'stripe' });
  });

  it('adds up every matching row, not only the page', async () => {
    const page = await list('?pageSize=1');

    expect(page.items).toHaveLength(1);
    expect([page.total, page.totals]).toEqual([4, totals]);
  });

  it('filters by kind, status, day and reference or name', async () => {
    expect(await rows('?type=refund')).toEqual([['SA-CARD0001', 'refund', 2000]]);
    expect(await rows('?status=due')).toEqual([['SA-CASH0001', 'payment', 21_000]]);
    expect((await list('?from=2027-03-03&to=2027-03-04')).total).toBe(2);
    expect((await list('?q=sa-card')).total).toBe(2);
    expect((await list('?q=gone guest')).total).toBe(1);
    expect((await list('?q=nobody')).totals).toEqual({
      collectedMinor: 0,
      refundedMinor: 0,
      dueMinor: 0,
    });
    expect((await admin.get('/admin/payments?from=2027-03-04&to=2027-03-03')).status).toBe(400);
  });

  it('needs reports.read', async () => {
    const reservations = await staff('reservations');

    expect((await reservations.get('/admin/payments')).status).toBe(403);
    expect((await reservations.get('/admin/payments/export.csv')).status).toBe(403);
    expect((await new Client(t.base).get('/admin/payments')).status).toBe(401);
  });
});

describe('GET /admin/payments/export.csv', () => {
  it('writes refunds as negatives, VAT only on money taken, and no formulas', async () => {
    const reply = await admin.get('/admin/payments/export.csv');

    const lines = reply.raw.toString('utf8').trim().split('\r\n');
    expect(reply.headers.get('content-type')).toContain('text/csv');
    expect(lines[0]).toContain('"Amount AED","VAT AED","Status"');
    expect(lines[1]).toContain('"SA-CARD0001","Card Guest","stripe","refund","-20.00","-0.95"');
    expect(lines[2]).toContain('"50.00","","cancelled"');
    expect(lines[3]).toContain(`"'=Cash Guest","pay_on_arrival","payment","210.00",""`);
    expect(lines[4]).toContain('"105.00","5.00","partially_refunded"');
  });

  it('applies the filters and records the export without the search text', async () => {
    const reply = await admin.get('/admin/payments/export.csv?type=refund&q=card');

    expect(reply.raw.toString('utf8').trim().split('\r\n')).toHaveLength(2);
    const audits = model<AuditLog>(AuditLog.name);
    const entry = await audits.findOne({ action: 'payment.export', 'meta.type': 'refund' }).lean();
    expect(entry!.meta).toMatchObject({ rows: 1, isSearch: true });
    expect(JSON.stringify(entry!.meta)).not.toContain('card');
  });
});

describe('a search that matches many bookings', () => {
  const MANY = 700;

  beforeAll(async () => {
    const rows = Array.from({ length: MANY }, (_, index) => ({
      _id: new Types.ObjectId(),
      reference: `SA-BULK${String(index).padStart(4, '0')}`,
      contact: { name: 'Bulk Guest' },
      status: 'confirmed',
      createdAt: day(1),
    }));
    await model<Order>(Order.name).collection.insertMany(rows);
    await model<Payment>(Payment.name).collection.insertMany(
      rows.map((row) => ({
        orderId: String(row._id),
        provider: 'stripe',
        providerRef: `bulk_${row.reference}`,
        status: 'paid',
        amountMinor: 100,
        createdAt: day(1),
      })),
    );
  });

  it('totals and exports every one of them', async () => {
    const found = await list('?q=bulk guest&pageSize=10');
    const csv = await admin.get('/admin/payments/export.csv?q=SA-BULK');

    expect([found.total, found.totals.collectedMinor]).toEqual([MANY, MANY * 100]);
    expect(csv.raw.toString('utf8').trim().split('\r\n')).toHaveLength(MANY + 1);
  });
});
