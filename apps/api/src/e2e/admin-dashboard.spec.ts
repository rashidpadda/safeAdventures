/** B31: the dashboard over HTTP, with and without the right to see money. */
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import {
  dashboardSchema,
  gulfDate,
  tourReportSchema,
  type StaffRole,
} from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { User } from '../schemas';
import { ADMIN, Client, TestApp, startApp } from './harness';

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
