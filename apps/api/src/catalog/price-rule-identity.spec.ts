/** B36a: every price rule can be addressed and versioned; the base prices are not rules. */
import mongoose, { Connection, Model, Types } from 'mongoose';
import { startMemoryMongo, stopMemoryMongo } from '../database/memory-mongo';
import { Variant, VariantSchema } from '../schemas';
import { PriceRuleBackfillService } from './price-rule-backfill.service';
import { identifiedRules } from './price-rule-identity';

jest.setTimeout(120_000);

let connection: Connection;
let variants: Model<Variant>;
let backfill: PriceRuleBackfillService;

beforeAll(async () => {
  connection = await mongoose.createConnection(await startMemoryMongo()).asPromise();
  variants = connection.model<Variant>(Variant.name, VariantSchema);
  backfill = new PriceRuleBackfillService(variants);
});

afterAll(async () => {
  await connection?.close();
  await stopMemoryMongo();
});

beforeEach(async () => {
  await variants.deleteMany();
});

const BASE = { paxType: 'adult', amountMinor: 1000, priority: 0 };
const FRIDAY = { paxType: 'adult', amountMinor: 1200, priority: 5, daysOfWeek: [5] };
const AT = new Date('2027-01-01T08:00:00.000Z');

async function stored(rules: object[]) {
  const _id = new Types.ObjectId();
  const own = { productId: 'p', slug: String(_id) };
  await variants.collection.insertOne({ _id, ...own, priceRules: rules, updatedAt: AT });
  return _id;
}
const rulesOf = async (_id: Types.ObjectId) =>
  (await variants.findById(_id).lean())?.priceRules as Record<string, unknown>[];

describe('identifiedRules', () => {
  it('gives each rule above the base an id and a version, and leaves base prices alone', () => {
    const [base, friday] = identifiedRules([BASE, FRIDAY], AT);

    expect(base).toEqual(BASE);
    expect(friday).toEqual({
      ...FRIDAY,
      id: expect.stringMatching(/^[a-f0-9]{24}$/),
      updatedAt: AT,
    });
  });

  it('keeps what a rule already has', () => {
    const [friday] = identifiedRules([FRIDAY], AT);

    expect(identifiedRules([friday!], new Date())).toEqual([friday]);
  });
});

describe('price rule backfill', () => {
  it('fills stored rules once, leaving the package’s own version alone', async () => {
    const id = await stored([BASE, FRIDAY]);
    const untouched = await stored([BASE]);

    expect(await backfill.run()).toBe(1);
    const first = await rulesOf(id);
    expect(await backfill.run()).toBe(0);

    expect(first[0]).toEqual(BASE);
    expect(first[1]).toMatchObject({ id: expect.any(String), updatedAt: AT });
    expect(await rulesOf(id)).toEqual(first);
    expect(await rulesOf(untouched)).toEqual([BASE]);
    const kept = await variants.findById(id).lean<{ updatedAt: Date }>();
    expect(kept?.updatedAt).toEqual(AT);
  });
});
