/** B39: the packages of a tour, over HTTP. The module is registered here until B43. */
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { addonSchema, productSchema, variantSchema, type StaffRole } from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { AuditLog, Inventory, User, Product } from '../schemas';
import { InventoryHorizonService } from '../commerce/inventory-horizon.service';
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
  // Straight to the database: the admin publishes only a tour that already has a package.
  await model<Product>(Product.name).updateOne({ _id: tourId }, { status: 'published' });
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

describe('PATCH …/variants/:variantId', () => {
  const change = (variant: { id: string; updatedAt: string }, body: object, browser = admin) =>
    browser.patch(`/admin/catalog/products/${tourId}/variants/${variant.id}`, {
      updatedAt: variant.updatedAt,
      ...body,
    });
  const rows = () => model<Inventory>(Inventory.name);
  const day = (ahead: number) =>
    new Date(Date.now() + 4 * 3_600_000 + ahead * 86_400_000).toISOString().slice(0, 10);

  async function made(name: string) {
    return variantSchema.parse((await create({ name: { en: name, ar: '' } })).body);
  }

  it('merges prices by guest type, gives a new version and records it', async () => {
    const variant = await made('Merge');

    const reply = await change(variant, { prices: [price('adult', 12000)], maxPax: 4 });

    const saved = variantSchema.parse(reply.body);
    expect(saved.prices).toEqual([price('adult', 12000), ...EVERY_GUEST.slice(1)]);
    expect(saved).toMatchObject({ maxPax: 4, slots: variant.slots });
    expect(saved.updatedAt).not.toBe(variant.updatedAt);
    const audits = model<AuditLog>(AuditLog.name);
    expect(await audits.countDocuments({ action: 'product.variant.update' })).toBeGreaterThan(0);
  });

  it('refuses an older version, and a package on sale without every price', async () => {
    const variant = await made('Refused');
    await change(variant, { cutoffMinutes: 90 });

    const stale = await change(variant, { cutoffMinutes: 30 });
    const fresh = (await tour()).variants.find((row) => row.id === variant.id)!;
    await change(fresh, { allowChild: false });
    const noChild = (await tour()).variants.find((row) => row.id === variant.id)!;
    const unpriced = await change(noChild, { allowChild: true });

    expect([stale.status, stale.body.code]).toEqual([409, 'VERSION_CONFLICT']);
    expect([unpriced.status, unpriced.body.fields[0].path]).toEqual([400, 'prices']);
  });

  it('moves capacity on coming days, keeping a day set by hand', async () => {
    const variant = await made('Capacity');
    await rows().updateOne({ variantId: variant.id, date: day(3), slot: '09:00' }, { capacity: 7 });

    await change(variant, { capacity: 30 });

    const at = async (ahead: number) =>
      (await rows().findOne({ variantId: variant.id, date: day(ahead), slot: '09:00' }))?.capacity;
    expect([await at(2), await at(3)]).toEqual([30, 7]);
  });

  it('refuses a capacity under what is taken, changing nothing', async () => {
    const variant = await made('Taken');
    await rows().updateOne(
      { variantId: variant.id, date: day(4), slot: '09:00' },
      { booked: 5, held: 1 },
    );

    const reply = await change(variant, { capacity: 5 });

    expect([reply.status, reply.body.code]).toEqual([409, 'BELOW_TAKEN']);
    expect(await rows().countDocuments({ variantId: variant.id, capacity: 5 })).toBe(0);
  });

  const rowOf = (variantId: string, ahead: number, slot = '15:00') =>
    rows()
      .findOne({ variantId, date: day(ahead), slot })
      .lean();
  const setByStaff = (variantId: string, ahead: number, slot: string, fields: object) =>
    rows().updateOne({ variantId, date: day(ahead), slot }, { $set: fields });

  it('never moves a capacity staff set, even one equal to the package’s', async () => {
    const variant = await made('Pinned');
    await setByStaff(variant.id, 3, '09:00', { capacity: variant.capacity, capacitySet: true });

    await change(variant, { capacity: 30 });

    expect((await rowOf(variant.id, 3, '09:00'))?.capacity).toBe(variant.capacity);
    expect((await rowOf(variant.id, 2, '09:00'))?.capacity).toBe(30);
  });

  it('keeps what was set by hand on an empty time that is removed and added again', async () => {
    const variant = await made('Removed');
    await setByStaff(variant.id, 3, '15:00', { capacity: 4, capacitySet: true });
    await setByStaff(variant.id, 4, '15:00', { partnerHold: 2 });
    await setByStaff(variant.id, 5, '15:00', { note: 'Guide arrives late' });

    const without = variantSchema.parse((await change(variant, { slots: ['09:00'] })).body);
    const gone = await rowOf(variant.id, 2);
    await change(without, { slots: ['09:00', '15:00'] });
    await t.app.get(InventoryHorizonService).fill(new Date(), 10);

    // An untouched empty departure is removed, and made again with the package's figures.
    expect(gone).toBeNull();
    expect((await rowOf(variant.id, 2))?.capacity).toBe(variant.capacity);
    expect(await rowOf(variant.id, 3)).toMatchObject({ capacity: 4, blocked: false });
    expect(await rowOf(variant.id, 4)).toMatchObject({ partnerHold: 2, blocked: false });
    expect(await rowOf(variant.id, 5)).toMatchObject({ note: 'Guide arrives late' });
  });

  it('counts seats held for partners as taken', async () => {
    const variant = await made('Partners');
    await setByStaff(variant.id, 4, '09:00', { booked: 3, partnerHold: 3 });

    const reply = await change(variant, { capacity: 5 });

    expect([reply.status, reply.body.code]).toEqual([409, 'BELOW_TAKEN']);
  });

  it('sells nothing at a time the package no longer has, even if a departure is stored', async () => {
    const variant = await made('Raced');
    await change(variant, { slots: ['09:00'] });
    // What a horizon fill that had read the package before the change could leave behind.
    await rows().create({
      variantId: variant.id,
      date: day(3),
      slot: '15:00',
      capacity: 20,
      cutoffMinutes: 60,
    });

    const reply = await new Client(t.base).post('/pricing/quote', {
      productId: tourId,
      variantId: variant.id,
      date: day(3),
      slot: '15:00',
      pax: { adult: 1, child: 0, infant: 0 },
      addons: [],
    });

    expect(reply.body.availability.bookable).toBe(false);
  });

  it('closes a removed time, reopening only what it closed', async () => {
    const variant = await made('Times');
    const booked = { variantId: variant.id, date: day(5), slot: '15:00' };
    const closed = { variantId: variant.id, date: day(6), slot: '09:00' };
    await rows().updateOne(booked, { booked: 2 });
    await rows().updateOne(closed, { blocked: true });

    const first = variantSchema.parse((await change(variant, { slots: ['09:00'] })).body);

    expect(await rows().countDocuments({ variantId: variant.id, slot: '15:00' })).toBe(1);
    expect((await rows().findOne(booked))?.blocked).toBe(true);
    await change(first, { slots: ['09:00', '15:00'] });
    expect((await rows().findOne(booked))?.blocked).toBe(false);
    expect((await rows().findOne(closed))?.blocked).toBe(true);
    const later = { variantId: variant.id, date: day(7), slot: '15:00' };
    expect(await rows().countDocuments(later)).toBe(1);
  });

  it('takes a package off sale and out of the "from" price', async () => {
    const cheap = variantSchema.parse(
      (
        await create({
          name: { en: 'Cheap', ar: '' },
          prices: [price('adult', 100), ...EVERY_GUEST.slice(1)],
        })
      ).body,
    );
    expect((await tour()).fromPriceMinor).toBe(100);

    await change(cheap, { isActive: false });

    expect((await tour()).fromPriceMinor).toBeGreaterThan(100);
  });

  it('needs the permissions, and a package of that tour', async () => {
    const variant = await made('Guarded');
    const user = await model<User>(User.name).findOne({
      email: 'reservations-variants@example.test',
    });
    const reservations = new Client(t.base);
    const claims = { sub: user!.id, role: 'admin', email: user!.email };
    const secret = process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret-change-me';
    reservations.cookies.set('sa_access', t.app.get(JwtService).sign(claims, { secret }));
    const unknown = { id: '000000000000000000000000', updatedAt: variant.updatedAt };

    expect((await change(variant, { capacity: 9 }, reservations)).status).toBe(403);
    expect((await change(unknown, { capacity: 9 })).status).toBe(404);
  });
});

describe('extras of a tour', () => {
  const extra = { name: { en: 'Quad Bike', ar: '' }, priceMinor: 15000, perPax: false, maxQty: 4 };
  const path = () => `/admin/catalog/products/${tourId}/addons`;
  const add = (changes: object = {}, browser = admin) =>
    browser.post(path(), { ...extra, ...changes });

  it('adds one, on sale, with its own web name, and records it', async () => {
    const first = addonSchema.parse((await add()).body);
    const second = addonSchema.parse((await add()).body);

    expect([first.slug, second.slug]).toEqual(['quad-bike', 'quad-bike-2']);
    expect(first).toMatchObject({ isActive: true, priceMinor: 15000 });
    const audits = model<AuditLog>(AuditLog.name);
    expect(await audits.countDocuments({ action: 'product.addon.create' })).toBeGreaterThan(0);
  });

  it('may be free, but never a negative price', async () => {
    expect((await add({ priceMinor: 0 })).status).toBe(201);
    expect((await add({ priceMinor: -1 })).status).toBe(400);
  });

  it('changes what was sent, and is switched off rather than deleted', async () => {
    const made = addonSchema.parse((await add({ name: { en: 'Camel', ar: '' } })).body);

    const reply = await admin.patch(`${path()}/${made.id}`, { priceMinor: 900, isActive: false });

    expect(addonSchema.parse(reply.body)).toMatchObject({ priceMinor: 900, isActive: false });
    expect(reply.body.name).toEqual(made.name);
    expect((await tour()).addons.map((row) => row.id)).toContain(made.id);
    const shop = await new Client(t.base).get(`/catalog/products/${newTour.slug}`);
    expect(shop.body.addons.map((row: { id: string }) => row.id)).not.toContain(made.id);
  });

  it('needs the permissions, and an extra of that tour', async () => {
    const user = await model<User>(User.name).findOne({
      email: 'reservations-variants@example.test',
    });
    const reservations = new Client(t.base);
    const claims = { sub: user!.id, role: 'admin', email: user!.email };
    const secret = process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret-change-me';
    reservations.cookies.set('sa_access', t.app.get(JwtService).sign(claims, { secret }));
    const unknown = `${path()}/000000000000000000000000`;

    expect((await add({}, reservations)).status).toBe(403);
    expect((await admin.patch(unknown, { priceMinor: 1 })).status).toBe(404);
  });
});
