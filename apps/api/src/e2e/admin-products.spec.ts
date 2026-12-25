/** B37: the tours of the admin, over HTTP. The module is registered here until B43. */
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { productListSchema, productSchema, type StaffRole } from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { AuditLog, User } from '../schemas';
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

const text = { en: 'Test New Tour', ar: '' };
const newTour = {
  slug: 'test-new-tour',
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
const create = (changes: object = {}, browser = admin) =>
  browser.post('/admin/catalog/products', { ...newTour, ...changes });

describe('POST /admin/catalog/products', () => {
  it('creates a hidden tour, last in order, unseen by the storefront, and records it', async () => {
    const before = await list();

    const reply = await create();

    expect(reply.status).toBe(201);
    const made = productSchema.parse(reply.body);
    expect(made).toMatchObject({ status: 'hidden', fromPriceMinor: 0, variants: [], addons: [] });
    expect(made.order).toBeGreaterThan(Math.max(...before.map((tour) => tour.order)));
    expect((await new Client(t.base).get('/catalog/products/test-new-tour')).status).toBe(404);
    const audits = t.app.get<Model<AuditLog>>(getModelToken(AuditLog.name));
    expect(await audits.countDocuments({ action: 'product.create', entityId: made.id })).toBe(1);
  });

  it('refuses a web address already taken, even when two arrive at once', async () => {
    const replies = await Promise.all([
      create({ slug: 'test-twin' }),
      create({ slug: 'test-twin' }),
    ]);

    expect(replies.map((reply) => reply.status).sort()).toEqual([201, 409]);
    const refused = replies.find((reply) => reply.status === 409);
    expect(refused?.body.code).toBe('SLUG_TAKEN');
  });

  it.each([
    ['categorySlug', { categorySlug: 'no-such-service' }],
    ['citySlug', { citySlug: 'atlantis' }],
    ['imageKey', { imageKey: 'not-a-photo' }],
    ['cancellation.hours', { cancellation: { kind: 'free_until_hours', summary: text } }],
    ['cancellation.hours', { cancellation: { kind: 'non_refundable', hours: 4, summary: text } }],
    ['status', { status: 'published' }],
  ])('refuses a bad %s, creating nothing', async (field, change) => {
    const before = (await list()).length;

    const reply = await create({ slug: 'test-refused', ...change });

    expect(reply.status).toBe(400);
    expect(reply.body.fields.map((entry: { path: string }) => entry.path)).toContain(field);
    expect((await list()).length).toBe(before);
  });

  it('needs catalog.write', async () => {
    const finance = await staff('finance');

    expect((await create({ slug: 'test-forbidden' }, finance)).status).toBe(403);
  });
});
