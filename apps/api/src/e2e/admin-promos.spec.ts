/** B53: promo codes over HTTP. Registered here until the cut-over (B54). */
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { promoListSchema, promoSchema, type StaffRole } from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { AuditLog, Promo, User } from '../schemas';
import { ADMIN, Client, TestApp, contact, nextWeekday, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let admin: Client;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));
const promos = () => model<Promo>(Promo.name);

beforeAll(async () => {
  t = await startApp({}, [
    async () => (await import('../admin/promos/promos.module')).PromosModule,
  ]);
  admin = new Client(t.base);
  await admin.post('/auth/login', ADMIN);
});

afterAll(async () => {
  await t?.close();
});

const PATH = '/admin/promos';
let codes = 0;
const newCode = (change: object = {}) => ({
  code: `NEW${(codes += 1)}`,
  discount: { type: 'percent', percent: 10 },
  minSpendMinor: 0,
  usageLimit: 20,
  perGuestLimit: null,
  isFirstBookingOnly: false,
  minPax: 1,
  productSlugs: [],
  ...change,
});
async function create(change: object = {}) {
  const reply = await admin.post(PATH, newCode(change));
  expect(reply.status).toBe(201);
  return promoSchema.parse(reply.body);
}
const patch = (id: string, body: object, browser = admin) => browser.patch(`${PATH}/${id}`, body);
const listed = async () => promoListSchema.parse((await admin.get(PATH)).body);

async function staff(staffRole: StaffRole) {
  const user = await model<User>(User.name).create({
    email: `${staffRole}-promos@example.test`,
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

/** A guest's checkout of one tour with the code. */
async function checkoutWith(code: string, email: string) {
  const guest = new Client(t.base);
  const tour = (await guest.get('/catalog/products/buggy-1000cc-two-seat')).body;
  const variant = tour.variants[0];
  await guest.post('/cart/items', {
    productId: tour.id,
    variantId: variant.id,
    date: nextWeekday(2),
    slot: variant.slots[0],
    pax: { adult: 1, child: 0, infant: 0 },
    addons: [],
  });
  await guest.post('/cart/promo', { code });
  return guest.post('/checkout/start', contact(email));
}

describe('promo codes', () => {
  it('are listed newest first, rows stored before the new rules included', async () => {
    await promos().collection.insertOne({
      code: 'OLDSTYLE',
      type: 'fixed',
      value: 5000,
      usageLimit: 3,
    });
    const made = await create();

    const list = await listed();

    expect(list[0]!.id).toBe(made.id);
    expect(list.find((promo) => promo.code === 'OLDSTYLE')).toMatchObject({
      discount: { type: 'fixed', amountMinor: 5000 },
      usedCount: 0,
      isActive: true,
      perGuestLimit: null,
      productSlugs: [],
      minPax: 1,
    });
  });

  it('are created on and unused, once per code, and audited', async () => {
    const made = await create({ validFrom: '2027-01-01', validTo: '2027-02-01' });

    const again = await admin.post(PATH, newCode({ code: made.code }));

    expect(made).toMatchObject({ usedCount: 0, isActive: true, validTo: '2027-02-01' });
    expect([again.status, again.body.code]).toEqual([409, 'CODE_TAKEN']);
    const entries = await model<AuditLog>(AuditLog.name).find({ entityId: made.id }).lean();
    expect(entries.map((entry) => entry.action)).toEqual(['promo.create']);
  });

  it('change only what is sent, and lose an emptied date', async () => {
    const made = await create({ validFrom: '2027-01-01', validTo: '2027-02-01' });

    const reply = await patch(made.id, {
      updatedAt: made.updatedAt,
      isActive: false,
      discount: { type: 'fixed', amountMinor: 700 },
      validTo: null,
    });

    expect(reply.status).toBe(200);
    const saved = promoSchema.parse(reply.body);
    expect(saved).toMatchObject({
      isActive: false,
      discount: { type: 'fixed', amountMinor: 700 },
      validFrom: '2027-01-01',
    });
    expect(saved.validTo).toBeUndefined();
    expect(saved.updatedAt).not.toBe(made.updatedAt);
    const entries = await model<AuditLog>(AuditLog.name).find({ entityId: made.id }).lean();
    expect(entries.map((entry) => entry.action).sort()).toEqual(['promo.create', 'promo.update']);
  });

  it('refuse a change from a stale read, and take one for an old row', async () => {
    const made = await create();
    await patch(made.id, { updatedAt: made.updatedAt, minPax: 2 });

    const stale = await patch(made.id, { updatedAt: made.updatedAt, minPax: 3 });

    expect([stale.status, stale.body.code]).toEqual([409, 'VERSION_CONFLICT']);
    await promos().collection.insertOne({
      code: 'OLDER',
      type: 'percent',
      value: 5,
      usageLimit: 3,
    });
    const old = (await listed()).find((promo) => promo.code === 'OLDER')!;
    expect((await patch(old.id, { updatedAt: old.updatedAt, minPax: 2 })).status).toBe(200);
  });

  it('are not made stale by a guest using them', async () => {
    const made = await create();

    expect((await checkoutWith(made.code, 'user@example.test')).status).toBe(201);
    const reply = await patch(made.id, { updatedAt: made.updatedAt, minPax: 2 });

    expect(reply.status).toBe(200);
    expect(reply.body.usedCount).toBe(1);
  });

  it('never hold a limit below the uses already taken', async () => {
    const made = await create();
    await promos().updateOne({ code: made.code }, { usedCount: 5 }, { timestamps: false });

    const low = await patch(made.id, { updatedAt: made.updatedAt, usageLimit: 4 });
    const exact = await patch(made.id, { updatedAt: made.updatedAt, usageLimit: 5 });

    expect([low.status, low.body.code]).toEqual([409, 'LIMIT_BELOW_USED']);
    expect(exact.status).toBe(200);
  });

  it('refuse dates that would run backwards', async () => {
    const made = await create({ validTo: '2027-02-01' });

    const reply = await patch(made.id, { updatedAt: made.updatedAt, validFrom: '2027-03-01' });

    expect([reply.status, reply.body.fields[0].path]).toEqual([400, 'validTo']);
  });

  it('need pricing.write, and a code that exists', async () => {
    const made = await create();
    const finance = await staff('finance');
    const change = { updatedAt: made.updatedAt, minPax: 2 };

    expect((await finance.get(PATH)).status).toBe(403);
    expect((await finance.get(`${PATH}/stats?days=30`)).status).toBe(403);
    expect((await finance.post(PATH, newCode())).status).toBe(403);
    expect((await patch(made.id, change, finance)).status).toBe(403);
    expect((await patch('000000000000000000000000', change)).status).toBe(404);
    expect((await patch('nonsense', change)).status).toBe(404);
  });
});
