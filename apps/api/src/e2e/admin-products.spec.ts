/** B37: the tours of the admin, over HTTP. The module is registered here until B43. */
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import {
  productListSchema,
  productSchema,
  serviceOptionListSchema,
  type StaffRole,
} from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { AuditLog, Inventory, User } from '../schemas';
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

describe('a free cancellation policy', () => {
  const policy = { kind: 'free_until_hours', hours: 24, percent: 50, summary: text };
  const named = (reply: { body: { fields?: { path: string }[] } }) =>
    reply.body.fields?.map((field) => field.path);

  it('takes no percentage, on a new tour or a saved one', async () => {
    const created = await create({ slug: 'test-percent', cancellation: policy });
    const [tour] = await list();
    const updated = await admin.patch(`/admin/catalog/products/${tour!.id}`, {
      cancellation: policy,
      updatedAt: tour!.updatedAt,
    });

    expect([created.status, named(created)]).toEqual([400, ['cancellation.percent']]);
    expect([updated.status, named(updated)]).toEqual([400, ['cancellation.percent']]);
  });
});

const seat = {
  name: { en: 'Shared Seat', ar: '' },
  kind: 'shared',
  minPax: 1,
  maxPax: 6,
  allowChild: false,
  allowInfant: false,
  slots: ['09:00'],
  capacity: 10,
  cutoffMinutes: 60,
  prices: [{ paxType: 'adult', amountMinor: 10000 }],
};

/** The tour with one package on sale, read again: adding it changed the version. */
async function priced(tour: { id: string }) {
  expect((await admin.post(`/admin/catalog/products/${tour.id}/variants`, seat)).status).toBe(201);
  return productSchema.parse((await admin.get(`/admin/catalog/products/${tour.id}`)).body);
}

describe('publishing a tour', () => {
  const publish = (tour: { id: string; updatedAt: string }) =>
    admin.patch(`/admin/catalog/products/${tour.id}`, {
      status: 'published',
      updatedAt: tour.updatedAt,
    });
  const read = async (id: string) =>
    productSchema.parse((await admin.get(`/admin/catalog/products/${id}`)).body);

  it('is refused while no package on sale has a price, changing nothing', async () => {
    const bare = productSchema.parse((await create({ slug: 'test-unpriced' })).body);

    const without = await publish(bare);
    const offSale = await priced(bare);
    const [only] = offSale.variants;
    await admin.patch(`/admin/catalog/products/${bare.id}/variants/${only!.id}`, {
      isActive: false,
      updatedAt: only!.updatedAt,
    });
    const withdrawn = await publish(await read(bare.id));

    expect([without.status, without.body.code]).toEqual([409, 'NO_PRICED_PACKAGE']);
    expect([withdrawn.status, withdrawn.body.code]).toEqual([409, 'NO_PRICED_PACKAGE']);
    expect((await read(bare.id)).status).toBe('hidden');
  });

  it('keeps its last priced package on sale until the tour is hidden', async () => {
    const tour = await priced((await create({ slug: 'test-last-package' })).body);
    await publish(tour);
    const [only] = tour.variants;
    const withdraw = async () => {
      const [current] = (await read(tour.id)).variants;
      return admin.patch(`/admin/catalog/products/${tour.id}/variants/${only!.id}`, {
        isActive: false,
        updatedAt: current!.updatedAt,
      });
    };

    const refused = await withdraw();
    const kept = await read(tour.id);
    await admin.patch(`/admin/catalog/products/${tour.id}`, {
      status: 'hidden',
      updatedAt: kept.updatedAt,
    });

    expect([refused.status, refused.body.code]).toEqual([409, 'NO_PRICED_PACKAGE']);
    expect(kept.variants[0]!.isActive).toBe(true);
    expect((await withdraw()).status).toBe(200);
  });

  it('is allowed once a package on sale has a price', async () => {
    const tour = await priced((await create({ slug: 'test-priced' })).body);

    expect((await publish(tour)).status).toBe(200);
  });
});

describe('PATCH /admin/catalog/products/:id', () => {
  const made = async (slug: string) => productSchema.parse((await create({ slug })).body);
  const change = (id: string, body: object, browser = admin) =>
    browser.patch(`/admin/catalog/products/${id}`, body);
  const audits = () => t.app.get<Model<AuditLog>>(getModelToken(AuditLog.name));

  it('saves only what was sent, gives a new version and records it', async () => {
    const tour = await priced(await made('test-update'));

    const reply = await change(tour.id, {
      title: { en: 'Renamed', ar: 'معاد' },
      status: 'published',
      featured: true,
      updatedAt: tour.updatedAt,
    });

    expect(reply.status).toBe(200);
    const saved = productSchema.parse(reply.body);
    expect(saved).toMatchObject({ title: { en: 'Renamed' }, status: 'published', featured: true });
    expect(saved.summary).toEqual(tour.summary);
    expect(saved.updatedAt).not.toBe(tour.updatedAt);
    expect((await new Client(t.base).get('/catalog/products/test-update')).status).toBe(200);
    expect(await audits().countDocuments({ action: 'product.update', entityId: tour.id })).toBe(1);
  });

  it('refuses an older version with 409, overwriting and recording nothing', async () => {
    const tour = await made('test-stale');
    await change(tour.id, { durationMinutes: 90, updatedAt: tour.updatedAt });

    const reply = await change(tour.id, { durationMinutes: 120, updatedAt: tour.updatedAt });

    expect([reply.status, reply.body.code]).toEqual([409, 'VERSION_CONFLICT']);
    const stored = (await admin.get(`/admin/catalog/products/${tour.id}`)).body;
    expect(stored.durationMinutes).toBe(90);
    expect(await audits().countDocuments({ action: 'product.update', entityId: tour.id })).toBe(1);
  });

  it('refuses a taken web address, an unknown service, a bad photo and an empty change', async () => {
    const tour = await made('test-refusals');
    const { updatedAt } = tour;

    const taken = await change(tour.id, { slug: 'test-new-tour', updatedAt });
    const unknown = await change(tour.id, { categorySlug: 'nothing', updatedAt });
    const photo = await change(tour.id, { imageKey: 'nope', updatedAt });
    const empty = await change(tour.id, { updatedAt });

    expect([taken.status, taken.body.code]).toEqual([409, 'SLUG_TAKEN']);
    expect([unknown.status, photo.status, empty.status]).toEqual([400, 400, 400]);
    expect((await admin.get(`/admin/catalog/products/${tour.id}`)).body).toEqual(tour);
  });

  it('leaves the price of a tour on sale as it was', async () => {
    const before = (await list()).find((tour) => tour.fromPriceMinor > 0)!;

    const reply = await change(before.id, {
      summary: { en: 'New words', ar: '' },
      updatedAt: before.updatedAt,
    });

    expect(reply.body.fromPriceMinor).toBe(before.fromPriceMinor);
    expect(reply.body.variants).toEqual(before.variants);
  });

  it('answers 404 for a tour that is not there, and needs catalog.write', async () => {
    const tour = await made('test-guarded');
    const body = { durationMinutes: 90, updatedAt: tour.updatedAt };

    expect((await change('000000000000000000000000', body)).status).toBe(404);
    // Made by an earlier case of this file.
    const user = await t.app
      .get<Model<User>>(getModelToken(User.name))
      .findOne({ email: 'finance@example.test' });
    expect(user).toBeTruthy();
    const finance = new Client(t.base);
    const claims = { sub: user!.id, role: 'admin', email: user!.email };
    const secret = process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret-change-me';
    finance.cookies.set('sa_access', t.app.get(JwtService).sign(claims, { secret }));
    expect((await change(tour.id, body, finance)).status).toBe(403);
  });
});

describe('POST :id/duplicate and DELETE :id', () => {
  const source = async () => (await list()).find((tour) => tour.addons.length > 0)!;
  const copy = (id: string, browser = admin) =>
    browser.post(`/admin/catalog/products/${id}/duplicate`);
  const remove = (id: string, browser = admin) => browser.delete(`/admin/catalog/products/${id}`);
  const audits = () => t.app.get<Model<AuditLog>>(getModelToken(AuditLog.name));
  const departures = (variantId: string) =>
    t.app.get<Model<Inventory>>(getModelToken(Inventory.name)).countDocuments({ variantId });

  it('copies a tour hidden, with its own packages, extras, rule ids and departures', async () => {
    const tour = await source();

    const reply = await copy(tour.id);

    expect(reply.status).toBe(201);
    const made = productSchema.parse(reply.body);
    expect(made).toMatchObject({ status: 'hidden', slug: `${tour.slug}-copy` });
    expect(made.title.en).toBe(`${tour.title.en} (copy)`);
    expect(made.variants.map((v) => v.prices)).toEqual(tour.variants.map((v) => v.prices));
    expect(made.addons.map((a) => a.priceMinor)).toEqual(tour.addons.map((a) => a.priceMinor));
    const ids = (p: typeof tour) =>
      p.variants.flatMap((v) => [v.id, ...v.priceRules.map((rule) => rule.id)]);
    expect(ids(made).filter((id) => ids(tour).includes(id))).toEqual([]);
    expect(await departures(made.variants[0]!.id)).toBeGreaterThan(0);
    expect(productSchema.parse((await copy(tour.id)).body).slug).toBe(`${tour.slug}-copy-2`);
    expect(await audits().countDocuments({ action: 'product.duplicate', entityId: made.id })).toBe(
      1,
    );
  });

  it('deletes a tour from the admin and the storefront, keeping the record', async () => {
    const made = productSchema.parse((await create({ slug: 'test-delete' })).body);

    const reply = await remove(made.id);

    expect(reply.body).toEqual({ ok: true });
    expect((await admin.get(`/admin/catalog/products/${made.id}`)).status).toBe(404);
    expect((await remove(made.id)).status).toBe(404);
    expect((await create({ slug: 'test-delete' })).status).toBe(409);
    expect(await audits().countDocuments({ action: 'product.delete', entityId: made.id })).toBe(1);
  });

  it('needs catalog.write and a tour that exists', async () => {
    const tour = await source();
    const user = await t.app
      .get<Model<User>>(getModelToken(User.name))
      .findOne({ email: 'finance@example.test' });
    const finance = new Client(t.base);
    const claims = { sub: user!.id, role: 'admin', email: user!.email };
    const secret = process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret-change-me';
    finance.cookies.set('sa_access', t.app.get(JwtService).sign(claims, { secret }));

    expect((await copy(tour.id, finance)).status).toBe(403);
    expect((await remove(tour.id, finance)).status).toBe(403);
    expect((await copy('000000000000000000000000')).status).toBe(404);
  });
});

describe('GET /admin/catalog/services', () => {
  it('lists each service by web address and name, for catalog.write', async () => {
    const reply = await admin.get('/admin/catalog/services');

    const services = serviceOptionListSchema.parse(reply.body);
    expect(services.map((row) => row.slug)).toContain('desert-safaris');
    expect((await new Client(t.base).get('/admin/catalog/services')).status).toBe(401);
  });
});
