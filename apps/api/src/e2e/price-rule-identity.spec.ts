/** B36c: giving rules an id changes no price, and saving in the old editor keeps the id. */
import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { PriceRuleBackfillService } from '../catalog/price-rule-backfill.service';
import { Product, Variant } from '../schemas';
import { ADMIN, Client, TestApp, startApp } from './harness';

jest.setTimeout(120_000);

interface Rule {
  priority: number;
  daysOfWeek?: number[];
  id?: string;
}

let t: TestApp;
let admin: Client;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));
const variants = () => model<Variant>(Variant.name);

beforeAll(async () => {
  t = await startApp();
  admin = new Client(t.base);
  await admin.post('/auth/login', ADMIN);
});

afterAll(async () => {
  await t?.close();
});

/** A seeded package with a rule above its base price, and its tour. */
async function ruled() {
  const variant = await variants()
    .findOne({ priceRules: { $elemMatch: { priority: { $gt: 0 } } } })
    .lean();
  const product = await model<Product>(Product.name).findById(variant!.productId).lean();
  const rules = variant!.priceRules as Rule[];
  return { variant: variant!, product: product!, rule: rules.find((row) => row.priority > 0)! };
}

/** The next date, within the horizon, on which the rule applies. */
function dayOf({ daysOfWeek = [] }: Rule) {
  for (let ahead = 2; ; ahead += 1) {
    const date = new Date(Date.now() + ahead * 86_400_000);
    if (daysOfWeek.length === 0 || daysOfWeek.includes(date.getUTCDay())) {
      return date.toISOString().slice(0, 10);
    }
  }
}

describe('price rule ids', () => {
  it('leave a quote exactly as it was before the backfill', async () => {
    const { variant, product, rule } = await ruled();
    const unfilled = (variant.priceRules as Rule[]).map(({ id: _, ...rest }) => rest);
    await variants().collection.updateOne({ _id: variant._id }, { $set: { priceRules: unfilled } });
    const selection = {
      productId: String(product._id),
      variantId: String(variant._id),
      date: dayOf(rule),
      slot: variant.slots[0],
      pax: { adult: 2, child: 0, infant: 0 },
      addons: [],
    };
    const before = await new Client(t.base).post('/pricing/quote', selection);
    expect(before.status).toBe(201);

    await t.app.get(PriceRuleBackfillService).run();
    const after = await new Client(t.base).post('/pricing/quote', selection);

    expect((await ruled()).rule.id).toEqual(expect.any(String));
    expect(after.body).toEqual(before.body);
  });

  it('survive a price saved in the old editor', async () => {
    const { variant, product } = await ruled();
    const idsOf = async () => {
      const stored = await variants().findById(variant._id).lean();
      return (stored!.priceRules as Rule[]).map((row) => row.id);
    };
    const before = await idsOf();

    const reply = await admin.patch(`/admin/catalog/products/${String(product._id)}`, {
      variants: [{ id: String(variant._id), prices: { adult: 26000 } }],
    });

    expect(reply.status).toBe(200);
    expect(before.some(Boolean)).toBe(true);
    expect(await idsOf()).toEqual(before);
  });
});

describe('price rule ids are never shared', () => {
  const idsOf = async (filter: object) => {
    const rows = await variants().find(filter).sort({ _id: 1 }).lean();
    return rows.flatMap((row) => (row.priceRules as Rule[]).flatMap((rule) => rule.id ?? []));
  };

  it('a duplicated tour names its rules afresh', async () => {
    const { product } = await ruled();

    const copy = await admin.post(`/admin/catalog/products/${String(product._id)}/duplicate`);

    const original = await idsOf({ productId: String(product._id) });
    const copied = await idsOf({ productId: copy.body.id });
    expect(copied).toHaveLength(original.length);
    expect(copied.filter((id) => original.includes(id))).toEqual([]);
  });

  it('the boot repair renames the later of two rules sharing an id', async () => {
    const { variant, rule } = await ruled();
    const [other] = await variants()
      .find({ _id: { $gt: variant._id }, productId: { $ne: variant.productId } })
      .sort({ _id: 1 })
      .limit(1)
      .lean();
    // The same id twice in one package, and again in a later one.
    await variants().collection.updateOne(
      { _id: variant._id },
      { $push: { priceRules: { ...rule, priority: 98 } as never } },
    );
    await variants().collection.updateOne(
      { _id: other!._id },
      { $push: { priceRules: { ...rule, priority: 97 } as never } },
    );
    const backfill = t.app.get(PriceRuleBackfillService);

    expect(await backfill.run()).toBe(2);

    const all = await idsOf({});
    expect(new Set(all).size).toBe(all.length);
    expect((await ruled()).rule.id).toBe(rule.id);
    expect(await backfill.run()).toBe(0);
  });
});

describe('rule conditions at checkout pricing', () => {
  it('takes a percentage off only for those booking far enough ahead', async () => {
    const { variant, product } = await ruled();
    const early = { paxType: 'adult', percent: -50, leadDays: 20, priority: 99 };
    await variants().collection.updateOne(
      { _id: variant._id },
      { $push: { priceRules: early as never } },
    );
    const adult = (
      variant.priceRules as unknown as { paxType: string; priority: number; amountMinor: number }[]
    ).find((row) => row.paxType === 'adult' && row.priority === 0)!.amountMinor;
    const quoteOn = async (ahead: number) => {
      const date = new Date(Date.now() + 4 * 3_600_000 + ahead * 86_400_000);
      const reply = await new Client(t.base).post('/pricing/quote', {
        productId: String(product._id),
        variantId: String(variant._id),
        date: date.toISOString().slice(0, 10),
        slot: variant.slots[0],
        pax: { adult: 1, child: 0, infant: 0 },
        addons: [],
      });
      return reply.body.quote.subtotalMinor as number;
    };

    expect(await quoteOn(25)).toBe(Math.round(adult / 2));
    expect(await quoteOn(10)).toBeGreaterThanOrEqual(adult);
  });
});
