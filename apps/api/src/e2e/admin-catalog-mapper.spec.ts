/** B36b: what is stored for every seeded tour fits the contract. */
import { getModelToken } from '@nestjs/mongoose';
import { productSchema } from '@safeadventures/shared';
import { Logger } from '@nestjs/common';
import type { Model } from 'mongoose';
import { toProduct } from '../admin/catalog/product.mapper';
import { ProductRepository } from '../admin/catalog/product.repository';
import { Addon, Category, City, Product, Variant } from '../schemas';
import { TestApp, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let repository: ProductRepository;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));

beforeAll(async () => {
  t = await startApp();
  repository = new ProductRepository(
    model<Product>(Product.name),
    model<Variant>(Variant.name),
    model<Addon>(Addon.name),
    model<Category>(Category.name),
    model<City>(City.name),
  );
});

afterAll(async () => {
  await t?.close();
});

const all = async () => (await repository.list()).map(toProduct);

describe('product mapper', () => {
  it('sends every seeded tour as the contract describes it', async () => {
    const products = await all();

    expect(products.length).toBeGreaterThan(3);
    for (const product of products) {
      const parsed = productSchema.safeParse(product);
      expect([product.slug, parsed.success ? [] : parsed.error.issues]).toEqual([product.slug, []]);
    }
    const rules = products.flatMap((product) => product.variants.flatMap((v) => v.priceRules));
    expect(rules.every((rule) => rule.id && rule.updatedAt)).toBe(true);
  });

  it('shows an incomplete cancellation as the refund rules treat it, and says so', async () => {
    const [first] = await repository.list();
    await model<Product>(Product.name).collection.updateOne(
      { _id: first!.product._id },
      { $set: { cancellation: { kind: 'partial', summary: { en: 'Half', ar: '' } } } },
    );
    const warned = jest.spyOn(Logger.prototype, 'warn');

    const [shown] = await all();

    expect(shown!.cancellation).toMatchObject({ kind: 'partial', hours: 0, percent: 0 });
    expect(warned).toHaveBeenCalledWith(expect.stringContaining(first!.product.slug));
    expect(productSchema.safeParse(shown).success).toBe(true);
  });

  it('leaves out a badge the contract does not know', async () => {
    const [first] = await repository.list();
    await model<Product>(Product.name).collection.updateOne(
      { _id: first!.product._id },
      { $set: { badges: ['instant', 'retired_badge'] } },
    );

    const [shown] = await all();

    expect(shown!.badges).toEqual(['instant']);
  });
});
