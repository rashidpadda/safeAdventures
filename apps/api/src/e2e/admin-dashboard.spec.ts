/** B31: the dashboard over HTTP, with and without the right to see money. */
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import {
  dashboardSchema,
  gulfDate,
  manifestSchema,
  tourReportSchema,
  type StaffRole,
} from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { BookingService } from '../commerce/booking.service';
import { Hold, User } from '../schemas';
import { ADMIN, Client, TestApp, contact, nextWeekday, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let owner: Client;
const today = gulfDate(new Date());

beforeAll(async () => {
  t = await startApp({}, [
    async () => (await import('../admin/dashboard/dashboard.module')).DashboardModule,
  ]);
  owner = new Client(t.base);
  await owner.post('/auth/login', ADMIN);
});

afterAll(async () => {
  await t?.close();
});

async function staff(staffRole: StaffRole) {
  const user = await t.app.get<Model<User>>(getModelToken(User.name)).create({
    email: `${staffRole}@example.test`,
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

const MONEY = ['currency', 'revenueMinor', 'revenueSameDayLastWeekMinor', 'refundsMinor'];

describe('GET /admin/dashboard', () => {
  it('answers an empty day in the contract, money included for reports.read', async () => {
    const reply = await owner.get('/admin/dashboard?date=2030-01-01');

    expect(reply.status).toBe(200);
    expect(dashboardSchema.parse(reply.body)).toMatchObject({
      revenueMinor: 0,
      departures: [],
      newBookings: 0,
    });
  });

  it('leaves every money field out for staff without reports.read', async () => {
    const reservations = await staff('reservations');

    const reply = await reservations.get(`/admin/dashboard?date=${today}`);

    expect(reply.status).toBe(200);
    dashboardSchema.parse(reply.body);
    for (const field of MONEY) expect(reply.body).not.toHaveProperty(field);
    expect(reply.body).toHaveProperty('refundsCount');
  });

  it('refuses a customer, a visitor and a date that is not one', async () => {
    const customer = new Client(t.base);
    const account = { name: 'Test Guest', email: 'dash@example.test', password: 'NewGuest!2026' };
    expect((await customer.post('/auth/register', account)).status).toBe(201);

    expect((await customer.get(`/admin/dashboard?date=${today}`)).status).toBe(403);
    expect((await new Client(t.base).get(`/admin/dashboard?date=${today}`)).status).toBe(401);
    expect((await owner.get('/admin/dashboard?date=tomorrow')).status).toBe(400);
  });
});

describe('GET /admin/reports/tours', () => {
  const range = `/admin/reports/tours?from=${today}&to=${today}`;

  it('needs reports.read, and a range that runs forwards', async () => {
    const report = await owner.get(range);
    expect(report.status).toBe(200);
    tourReportSchema.parse(report.body);
    const member = await staff('finance');
    expect((await member.get(range)).status).toBe(200);
    await t.app
      .get<Model<User>>(getModelToken(User.name))
      .updateOne({ email: 'finance@example.test' }, { staffRole: 'reservations' });
    expect((await member.get(range)).status).toBe(403);
    const backwards = '/admin/reports/tours?from=2030-02-01&to=2030-01-01';
    expect((await owner.get(backwards)).status).toBe(400);
  });
});

describe('GET /admin/availability/:date/manifest', () => {
  const date = nextWeekday(5);
  const path = `/admin/availability/${date}/manifest`;

  async function paidBooking() {
    const guest = new Client(t.base);
    const tour = (await guest.get('/catalog/products/buggy-1000cc-two-seat')).body;
    await guest.post('/cart/items', {
      productId: tour.id,
      variantId: tour.variants[0].id,
      date,
      slot: '08:00',
      pax: { adult: 2, child: 0, infant: 0 },
      addons: [],
    });
    const started = await guest.post('/checkout/start', contact('manifest@example.test'));
    await guest.post('/payments/dev/confirm', { paymentId: started.body.payment.id });
    return started.body as { orderId: string; reference: string };
  }

  it('lists who travels that day, and only bookings that travel', async () => {
    const booked = await paidBooking();
    const guest = new Client(t.base);
    const tour = (await guest.get('/catalog/products/buggy-1000cc-two-seat')).body;
    await guest.post('/cart/items', {
      productId: tour.id,
      variantId: tour.variants[0].id,
      date,
      slot: '08:00',
      pax: { adult: 1, child: 0, infant: 0 },
      addons: [],
    });
    await guest.post('/checkout/start', contact('unpaid@example.test'));

    const reply = await owner.get(path);

    expect(reply.status).toBe(200);
    expect(manifestSchema.parse(reply.body)).toEqual([
      expect.objectContaining({
        orderId: booked.orderId,
        reference: booked.reference,
        guestName: 'Noor Test',
        phone: '+971501112233',
        slot: '08:00',
        pax: { adult: 2, child: 0, infant: 0 },
      }),
    ]);
  });

  it('needs bookings.read and a real date', async () => {
    expect((await new Client(t.base).get(path)).status).toBe(401);
    expect((await owner.get('/admin/availability/someday/manifest')).status).toBe(400);
  });
});

describe('Needs attention and checkouts left unpaid', () => {
  const sweep = () =>
    (t.app.get(BookingService) as unknown as { sweepOnce(): Promise<void> }).sweepOnce();

  it('leaves out a checkout that only ran out of time: nothing failed to pay', async () => {
    const guest = new Client(t.base);
    const tour = (await guest.get('/catalog/products/buggy-1000cc-two-seat')).body;
    await guest.post('/cart/items', {
      productId: tour.id,
      variantId: tour.variants[0].id,
      date: nextWeekday(6),
      slot: '08:00',
      pax: { adult: 1, child: 0, infant: 0 },
      addons: [],
    });
    const started = await guest.post('/checkout/start', contact('lapsed@example.test'));
    await t.app
      .get<Model<Hold>>(getModelToken(Hold.name))
      .updateMany({ orderId: started.body.orderId }, { expiresAt: new Date(0) });
    await sweep();

    const reply = await owner.get(`/admin/dashboard?date=${today}`);

    const listed = dashboardSchema
      .parse(reply.body)
      .attention.flatMap((entry) => ('orderId' in entry ? [entry.orderId] : []));
    expect(listed).not.toContain(started.body.orderId);
  });
});
