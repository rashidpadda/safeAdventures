/** B39: the packages of a tour, over HTTP. The module is registered here until B43. */
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { productSchema, variantSchema, type StaffRole } from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { AuditLog, Inventory, User } from '../schemas';
import { ADMIN, Client, TestApp, nextWeekday, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let admin: Client;
let tourId: string;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));

const text = { en: 'Test Tour', ar: '' };
const newTour = {
  slug: 'test-packages',
  type: 'safari',
  categorySlug: 'desert-safaris',
  citySlug: 'dubai',
  title: text,
  summary: text,
  description: text,
  meetingPoint: { lat: 25, lng: 55, text },
  durationMinutes: 60,
  confirmationType: 'instant',
  cancellation: { kind: 'free_until_hours', hours: 24, summary: text },
  seoTitle: text,
  seoDescription: text,
  imageKey: 'dune-bashing',
};

beforeAll(async () => {
  t = await startApp({}, [
    async () => (await import('../admin/catalog/products.module')).ProductsModule,
  ]);
  admin = new Client(t.base);
  await admin.post('/auth/login', ADMIN);
  const made = await admin.post('/admin/catalog/products', newTour);
  tourId = made.body.id;
  await admin.patch(`/admin/catalog/products/${tourId}`, {
    status: 'published',
    updatedAt: made.body.updatedAt,
  });
});

afterAll(async () => {
  await t?.close();
});

async function staff(staffRole: StaffRole) {
  const user = await model<User>(User.name).create({
    email: `${staffRole}-variants@example.test`,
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

const price = (paxType: string, amountMinor: number) => ({ paxType, amountMinor });
const EVERY_GUEST = [price('adult', 10000), price('child', 5000), price('infant', 0)];
const shared = {
  name: { en: 'Shared Seat', ar: '' },
  kind: 'shared',
  minPax: 1,
  maxPax: 6,
  allowChild: true,
  allowInfant: true,
  slots: ['09:00', '15:00'],
  capacity: 20,
  cutoffMinutes: 60,
  prices: EVERY_GUEST,
};
const create = (changes: object = {}, browser = admin, productId = tourId) =>
  browser.post(`/admin/catalog/products/${productId}/variants`, { ...shared, ...changes });
const tour = async () =>
  productSchema.parse((await admin.get(`/admin/catalog/products/${tourId}`)).body);

describe('POST …/variants', () => {
  it.each([
    ['shared', EVERY_GUEST, ['adult', 'child', 'infant']],
    ['private', [price('vehicle', 90000), price('adult', 100)], ['vehicle']],
    ['vip', [price('vehicle', 120000)], ['vehicle']],
  ])('keeps the prices a %s package is charged by', async (kind, prices, kept) => {
    const reply = await create({ kind, prices, name: { en: `A ${kind} package`, ar: '' } });

    expect(reply.status).toBe(201);
    const made = variantSchema.parse(reply.body);
    expect(made).toMatchObject({ slug: `a-${kind}-package`, isActive: true });
    expect(made.prices.map((row) => row.paxType)).toEqual(kept);
  });

  it('is bookable at once, at its price, and sets the tour’s "from" price', async () => {
    const reply = await create({ prices: [price('adult', 4200), ...EVERY_GUEST.slice(1)] });
    const made = variantSchema.parse(reply.body);

    expect((await tour()).fromPriceMinor).toBe(4200);
    const rows = model<Inventory>(Inventory.name);
    expect(await rows.countDocuments({ variantId: made.id, capacity: 20 })).toBeGreaterThan(20);
    const quote = await new Client(t.base).post('/pricing/quote', {
      productId: tourId,
      variantId: made.id,
      date: nextWeekday(5),
      slot: '09:00',
      pax: { adult: 2, child: 0, infant: 0 },
      addons: [],
    });
    expect(quote.body.quote).toMatchObject({ ok: true, subtotalMinor: 8400 });
    const audits = model<AuditLog>(AuditLog.name);
    expect(await audits.countDocuments({ action: 'product.variant.create' })).toBeGreaterThan(0);
  });

  it('gives a second package of the same name its own web name', async () => {
    const name = { en: 'Twin Package', ar: '' };

    const [first, second] = [await create({ name }), await create({ name })];

    expect([first.body.slug, second.body.slug]).toEqual(['twin-package', 'twin-package-2']);
  });

  it.each([
    ['a free adult', { prices: [price('adult', 0), price('child', 1), price('infant', 0)] }],
    ['a free vehicle', { kind: 'private', prices: [price('vehicle', 0)] }],
    ['a guest without a price', { prices: [price('adult', 100)] }],
    ['a maximum below the minimum', { minPax: 5, maxPax: 2 }],
    ['a time listed twice', { slots: ['09:00', '09:00'] }],
  ])('refuses %s', async (_case, change) => {
    const before = (await tour()).variants.length;

    expect((await create(change)).status).toBe(400);

    expect((await tour()).variants).toHaveLength(before);
  });

  it('needs catalog.write and pricing.write, and a tour that exists', async () => {
    const reservations = await staff('reservations');

    expect((await create({}, reservations)).status).toBe(403);
    expect((await create({}, admin, '000000000000000000000000')).status).toBe(404);
  });
});
