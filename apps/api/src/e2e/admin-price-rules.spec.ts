/** B42: season and day rules of a package, over HTTP. Registered here until B43. */
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { priceRuleSchema, productSchema, type StaffRole } from '@safeadventures/shared';
import { Types, type Model } from 'mongoose';
import { PriceRuleBackfillService } from '../catalog/price-rule-backfill.service';
import { AuditLog, User, Variant } from '../schemas';
import { ADMIN, Client, TestApp, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let admin: Client;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));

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
  const user = await model<User>(User.name).create({
    email: `${staffRole}-rules@example.test`,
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

/** The first seeded tour with a shared package, and that package. */
async function shared() {
  const list = await admin.get('/admin/catalog/products');
  for (const row of list.body) {
    const tour = productSchema.parse(row);
    const variant = tour.variants.find((entry) => entry.kind === 'shared');
    if (variant) return { tour, variant };
  }
  throw new Error('No shared package is seeded');
}

const path = (variantId: string) => `/admin/catalog/variants/${variantId}/price-rules`;
const rule = { paxType: 'adult', percent: -50, priority: 90, isActive: true };
const add = (variantId: string, body: object = rule, browser = admin) =>
  browser.post(path(variantId), body);

const quote = async (
  productId: string,
  variant: { id: string; slots: string[] },
  ahead = 8,
): Promise<number> => {
  const date = new Date(Date.now() + 4 * 3_600_000 + ahead * 86_400_000);
  const reply = await new Client(t.base).post('/pricing/quote', {
    productId,
    variantId: variant.id,
    date: date.toISOString().slice(0, 10),
    slot: variant.slots[0],
    pax: { adult: 1, child: 0, infant: 0 },
    addons: [],
  });
  return reply.body.quote.subtotalMinor;
};

describe('price rules', () => {
  it('are added, listed and priced at once, then removed, each recorded', async () => {
    const { tour, variant } = await shared();
    const before = await quote(tour.id, variant);

    const reply = await add(variant.id);

    expect(reply.status).toBe(201);
    const made = priceRuleSchema.parse(reply.body);
    expect(made).toMatchObject({ variantId: variant.id, percent: -50 });
    expect((await admin.get(path(variant.id))).body).toContainEqual(made);
    expect(await quote(tour.id, variant)).toBeLessThan(before);
    const removed = await admin.delete(`${path(variant.id)}/${made.id}`);
    expect(removed.body).toEqual({ ok: true });
    expect(await quote(tour.id, variant)).toBe(before);
    const audits = model<AuditLog>(AuditLog.name);
    for (const action of ['product.rule.create', 'product.rule.delete']) {
      expect(await audits.countDocuments({ action })).toBeGreaterThan(0);
    }
  });

  it('change only what was sent, on the version read; null clears a condition', async () => {
    const { variant } = await shared();
    const body = { ...rule, validFrom: '2030-01-01', validTo: '2030-02-01' };
    const made = priceRuleSchema.parse((await add(variant.id, body)).body);
    const change = (changes: object, updatedAt = made.updatedAt) =>
      admin.patch(`${path(variant.id)}/${made.id}`, { updatedAt, ...changes });

    const reply = await change({ validTo: null, percent: null, amountMinor: 777 });

    const saved = priceRuleSchema.parse(reply.body);
    expect(saved).toMatchObject({ amountMinor: 777, validFrom: '2030-01-01', priority: 90 });
    expect([saved.percent, saved.validTo]).toEqual([undefined, undefined]);
    const stale = await change({ priority: 1 });
    expect([stale.status, stale.body.code]).toEqual([409, 'VERSION_CONFLICT']);
  });

  it('are refused for a guest the package does not take, or a free adult', async () => {
    const { variant } = await shared();

    const vehicle = await add(variant.id, { ...rule, paxType: 'vehicle' });
    const free = await add(variant.id, {
      paxType: 'adult',
      amountMinor: 0,
      priority: 5,
      isActive: true,
    });
    const both = await add(variant.id, { ...rule, amountMinor: 5 });

    expect([vehicle.status, free.status, both.status]).toEqual([400, 400, 400]);
    expect(vehicle.body.fields[0].path).toBe('paxType');
  });

  it('need pricing.write, and a package and rule that exist', async () => {
    const { variant } = await shared();
    const finance = await staff('finance');
    const unknown = '000000000000000000000000';

    expect((await add(variant.id, rule, finance)).status).toBe(403);
    expect((await finance.get(path(variant.id))).status).toBe(403);
    expect((await add(unknown)).status).toBe(404);
    expect((await admin.delete(`${path(variant.id)}/${unknown}`)).status).toBe(404);
  });
});

describe('a rule left without a base price (B43e)', () => {
  const seat = {
    name: { en: 'Test Car', ar: '' },
    kind: 'private',
    minPax: 1,
    maxPax: 6,
    allowChild: false,
    allowInfant: false,
    slots: ['09:00'],
    capacity: 5,
    cutoffMinutes: 60,
    prices: [{ paxType: 'vehicle', amountMinor: 100000 }],
  };

  /** A tour sold by the vehicle, with a dearer vehicle rule on every day. */
  async function carWithRule() {
    const { tour: seeded } = await shared();
    const tour = productSchema.parse(
      (await admin.post(`/admin/catalog/products/${seeded.id}/duplicate`)).body,
    );
    const root = `/admin/catalog/products/${tour.id}`;
    const made = (await admin.post(`${root}/variants`, seat)).body;
    await add(made.id, { paxType: 'vehicle', amountMinor: 120000, priority: 10, isActive: true });
    const current = async () =>
      productSchema
        .parse((await admin.get(root)).body)
        .variants.find((entry) => entry.id === made.id)!;
    await admin.patch(root, {
      status: 'published',
      updatedAt: (await admin.get(root)).body.updatedAt,
    });
    const change = async (body: object) => {
      const reply = await admin.patch(`${root}/variants/${made.id}`, {
        updatedAt: (await current()).updatedAt,
        ...body,
      });
      expect(reply.status).toBe(200);
    };
    return { tour, variant: { id: made.id as string, slots: seat.slots }, change };
  }

  const twoAdults = async (productId: string, variant: { id: string; slots: string[] }) => {
    const date = new Date(Date.now() + 4 * 3_600_000 + 8 * 86_400_000);
    const reply = await new Client(t.base).post('/pricing/quote', {
      productId,
      variantId: variant.id,
      date: date.toISOString().slice(0, 10),
      slot: variant.slots[0],
      pax: { adult: 2, child: 0, infant: 0 },
      addons: [],
    });
    return reply.body.quote.subtotalMinor as number;
  };
  const rulesOf = async (variantId: string) => (await admin.get(path(variantId))).body;

  it('never overrides the per-person price after the package changed kind and back', async () => {
    const { tour, variant, change } = await carWithRule();
    expect(await twoAdults(tour.id, variant)).toBe(120000);

    await change({ kind: 'shared', prices: [{ paxType: 'adult', amountMinor: 25000 }] });
    await change({ kind: 'private' });

    expect(await twoAdults(tour.id, variant)).toBe(50000);
    expect(await rulesOf(variant.id)).toMatchObject([{ paxType: 'vehicle', isActive: false }]);
  });

  it('is switched off by the boot repair, which changes no quote and repeats safely', async () => {
    const { tour, variant } = await carWithRule();
    const variants = model<Variant>(Variant.name);
    // As stored by a change made before this fix: per-person bases, the vehicle rule still on.
    await variants.collection.updateOne(
      { _id: new Types.ObjectId(variant.id), 'priceRules.priority': 0 },
      {
        $set: {
          'priceRules.$.paxType': 'adult',
          'priceRules.$.amountMinor': 25000,
        },
      },
    );
    const before = await twoAdults(tour.id, variant);
    const repair = t.app.get(PriceRuleBackfillService);

    expect(await repair.run()).toBe(1);

    expect(await twoAdults(tour.id, variant)).toBe(before);
    expect(before).toBe(50000);
    expect(await rulesOf(variant.id)).toMatchObject([{ paxType: 'vehicle', isActive: false }]);
    expect(await repair.run()).toBe(0);
  });
});
