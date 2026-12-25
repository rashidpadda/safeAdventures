/** B37: the tours of the admin, over HTTP. The module is registered here until B43. */
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { productListSchema, productSchema, type StaffRole } from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { User } from '../schemas';
import { ADMIN, Client, TestApp, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let admin: Client;

beforeAll(async () => {
  t = await startApp({}, [
    async () => (await import('../admin/catalog/products.module')).ProductsModule,
  ]);
  admin = new Client(t.base);
  await admin.post('/auth/login', ADMIN);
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

const list = async () => productListSchema.parse((await admin.get('/admin/catalog/products')).body);

describe('GET /admin/catalog/products', () => {
  it('lists every tour with its packages, and gets one', async () => {
    const tours = await list();
    const [first] = tours;

    const one = await admin.get(`/admin/catalog/products/${first!.id}`);

    expect(tours.length).toBeGreaterThan(3);
    expect(productSchema.parse(one.body)).toEqual(first);
  });

  it('answers 404 for a tour that is not there', async () => {
    for (const id of ['000000000000000000000000', 'nonsense']) {
      expect((await admin.get(`/admin/catalog/products/${id}`)).status).toBe(404);
    }
  });

  it('needs catalog.write', async () => {
    const reservations = await staff('reservations');
    const [first] = await list();

    expect((await reservations.get('/admin/catalog/products')).status).toBe(403);
    expect((await reservations.get(`/admin/catalog/products/${first!.id}`)).status).toBe(403);
    expect((await new Client(t.base).get('/admin/catalog/products')).status).toBe(401);
  });
});
