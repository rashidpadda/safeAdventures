/** B59, B60: one person per email across orders and accounts. Orders are written as stored. */
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import {
  customerDetailSchema,
  customerListSchema,
  gulfDate,
  type StaffRole,
} from '@safeadventures/shared';
import { Types, type Model } from 'mongoose';
import { customerKey } from '../commerce/customer-key';
import { AuditLog, Order, Payment, User } from '../schemas';
import { ADMIN, Client, TestApp, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let admin: Client;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));
const SECRET = 'dev-customer-id-secret';
const DAY_MS = 86_400_000;
const trip = (days: number) => gulfDate(new Date(Date.now() + days * DAY_MS));

interface Booking {
  email: string;
  name?: string;
  status?: string;
  dates?: string[];
  paidMinor?: number;
  refundedMinor?: number;
  daysAgo?: number;
}
let number = 0;

async function booking({
  email,
  name = 'Repeat Guest',
  status = 'confirmed',
  dates = [trip(10)],
  paidMinor = 10_000,
  refundedMinor = 0,
  daysAgo = 0,
}: Booking) {
  const _id = new Types.ObjectId();
  await model<Order>(Order.name).collection.insertOne({
    _id,
    reference: `SA-CUST${String((number += 1)).padStart(4, '0')}`,
    customerKey: customerKey(email, SECRET),
    contact: { name, email, phone: '+971500000001' },
    email,
    status,
    source: 'web',
    items: dates.map((date) => ({ date })),
    totals: { totalMinor: paidMinor },
    refundedMinor,
    createdAt: new Date(Date.now() - daysAgo * DAY_MS),
  });
  await model<Payment>(Payment.name).collection.insertOne({
    orderId: String(_id),
    providerRef: `cust_${number}`,
    amountMinor: paidMinor,
    status: status === 'pending_payment' ? 'requires_action' : 'paid',
  });
}

beforeAll(async () => {
  t = await startApp({}, [
    async () => (await import('../admin/customers/customers.module')).CustomersModule,
  ]);
  admin = new Client(t.base);
  await admin.post('/auth/login', ADMIN);
  const guest = 'repeat@example.test';
  await booking({ email: guest, name: 'Old Name', dates: [trip(-20)], daysAgo: 200 });
  await booking({ email: guest, dates: [trip(5), trip(30)], refundedMinor: 2000 });
  await booking({ email: guest, status: 'cancelled', dates: [trip(2)], paidMinor: 0 });
  await booking({ email: guest, status: 'pending_payment' });
  await booking({ email: 'big@example.test', name: 'Big Spender', paidMinor: 90_000 });
  await booking({ email: 'gave-up@example.test', name: 'Gave Up', status: 'failed' });
  await new Client(t.base).post('/auth/register', {
    name: 'Account Only',
    email: 'account@example.test',
    password: 'Sturdy!Pass2027',
  });
});

afterAll(async () => {
  await t?.close();
});

const list = async (query = '') => {
  const reply = await admin.get(`/admin/customers${query}`);
  expect(reply.status).toBe(200);
  return customerListSchema.parse(reply.body);
};
const names = async (query = '') => (await list(query)).items.map((person) => person.name);

async function staff(staffRole: StaffRole) {
  const user = await model<User>(User.name).create({
    email: `${staffRole}-people@example.test`,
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

describe('accounts from before the customers screen', () => {
  it('get the key their bookings carry, and a deleted one is nobody', async () => {
    const { AccountKeysService } = await import('../admin/customers/account-keys.service');
    const users = model<User>(User.name);
    const old = { name: 'Old Account', role: 'customer', passwordHash: 'x' };
    await users.collection.insertMany([
      { ...old, email: 'before@example.test' },
      { ...old, email: 'deleted-1@deleted.test', passwordHash: 'deleted' },
    ]);
    const before = (await list()).total;

    await t.app.get(AccountKeysService).run();

    expect((await list()).total).toBe(before + 1);
    expect((await list('?q=before@')).items[0]!.id).toBe(
      customerKey('before@example.test', SECRET),
    );
    await users.deleteMany({ name: 'Old Account' });
  });
});

describe('customers', () => {
  it('counts one person once, with money kept and the trips that will happen', async () => {
    const person = (await list('?q=repeat@')).items[0]!;

    expect(person).toEqual({
      id: customerKey('repeat@example.test', SECRET),
      name: 'Repeat Guest',
      email: 'repeat@example.test',
      phone: '+971500000001',
      bookings: 3,
      currency: 'AED',
      spendMinor: 18_000,
      lastTrip: trip(-20),
      nextTrip: trip(5),
      source: 'web',
    });
  });

  it('includes accounts that never booked, and nobody who only gave up', async () => {
    const all = await list();

    expect(all.items.map((person) => person.name).sort()).toEqual([
      'Account Only',
      'Big Spender',
      'Repeat Guest',
    ]);
    expect(all.items.find((person) => person.name === 'Account Only')).toMatchObject({
      bookings: 0,
      spendMinor: 0,
      source: null,
      nextTrip: null,
    });
  });

  it('sorts, filters by segment and pages', async () => {
    expect(await names()).toEqual(['Repeat Guest', 'Big Spender', 'Account Only']);
    expect((await names('?sort=-spend'))[0]).toBe('Big Spender');
    expect(await names('?segment=returning')).toEqual(['Repeat Guest']);
    expect((await names('?segment=upcoming')).sort()).toEqual(['Big Spender', 'Repeat Guest']);
    const page = await list('?pageSize=1&page=2');
    expect([page.items.length, page.total]).toEqual([1, 3]);
  });

  it('gives the figures over everyone, whatever is searched', async () => {
    const { summary, total } = await list('?q=nobody');

    expect(total).toBe(0);
    // Money kept in 90 days: 8000 and 90000 over two bookings; the unpaid one is left out.
    expect(summary).toEqual({
      customers: 3,
      newThisMonth: 1,
      returningPercent: 50,
      averageSpendMinor: 49_000,
    });
  });

  it('shows one customer with their bookings, by an id that names no address', async () => {
    const id = customerKey('repeat@example.test', SECRET);

    const reply = await admin.get(`/admin/customers/${id}`);

    const person = customerDetailSchema.parse(reply.body);
    expect(person.orders).toHaveLength(3);
    expect((await admin.get(`/admin/customers/${'0'.repeat(64)}`)).status).toBe(404);
    expect((await admin.get('/admin/customers/repeat@example.test')).status).toBe(404);
  });

  it('exports for owners and admins only, and records it without the search text', async () => {
    const reply = await admin.get('/admin/customers/export.csv?q=big&sort=-spend');

    const lines = reply.raw.toString('utf8').trim().split('\r\n');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('"Big Spender","big@example.test"');
    const entry = await model<AuditLog>(AuditLog.name)
      .findOne({ action: 'customer.export' })
      .lean();
    expect(entry!.meta).toMatchObject({ rows: 1, isSearch: true });
    expect(JSON.stringify(entry!.meta)).not.toContain('big');
    for (const role of ['reservations', 'finance'] as const) {
      const member = await staff(role);
      expect((await member.get('/admin/customers')).status).toBe(200);
      expect((await member.get('/admin/customers/export.csv')).status).toBe(403);
    }
    expect((await new Client(t.base).get('/admin/customers')).status).toBe(401);
  });
});
