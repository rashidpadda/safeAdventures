/** Reads and writes of tours with their packages and extras. */
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, isValidObjectId, Model, Types } from 'mongoose';
import { Addon, Category, City, Product, Variant } from '../../schemas';

type Stored<Row> = Row & { _id: Types.ObjectId; updatedAt: Date };

export interface StoredTour {
  product: Stored<Product>;
  variants: Stored<Variant>[];
  addons: Stored<Addon>[];
}

@Injectable()
export class ProductRepository {
  constructor(
    @InjectModel(Product.name) private readonly products: Model<Product>,
    @InjectModel(Variant.name) private readonly variants: Model<Variant>,
    @InjectModel(Addon.name) private readonly addons: Model<Addon>,
    @InjectModel(Category.name) private readonly categories: Model<Category>,
    @InjectModel(City.name) private readonly cities: Model<City>,
  ) {}

  /** The services in menu order, for choosing and filtering. */
  services() {
    return this.categories.find().sort({ order: 1, _id: 1 }).select('slug name').lean();
  }

  /** The id of the service with this web address. */
  async categoryId(slug: string, session: ClientSession): Promise<string | null> {
    const found = await this.categories.findOne({ slug }).select('_id').session(session).lean();
    return found ? String(found._id) : null;
  }

  async cityId(slug: string, session: ClientSession): Promise<string | null> {
    const found = await this.cities.findOne({ slug }).select('_id').session(session).lean();
    return found ? String(found._id) : null;
  }

  /** Deleted tours keep their web address: old links must not lead to another tour. */
  async isSlugTaken(slug: string, session: ClientSession): Promise<boolean> {
    return Boolean(await this.products.exists({ slug }).session(session));
  }

  async lastOrder(session: ClientSession): Promise<number> {
    const last = await this.products
      .findOne()
      .sort({ order: -1 })
      .select('order')
      .session(session)
      .lean();
    return last?.order ?? 0;
  }

  async insert(product: Partial<Product>, session: ClientSession): Promise<string> {
    const [created] = await this.products.create([product], { session });
    return String(created!._id);
  }

  /** Every tour not deleted: the catalogue is small, and the screen filters it itself. */
  async list(): Promise<StoredTour[]> {
    const products = await this.products
      .find({ deletedAt: null })
      .sort({ order: 1, _id: 1 })
      .lean<Stored<Product>[]>();
    return this.withOptions(products);
  }

  async find(productId: string): Promise<StoredTour | null> {
    if (!isValidObjectId(productId)) return null;
    const product = await this.products
      .findOne({ _id: productId, deletedAt: null })
      .lean<Stored<Product>>();
    if (!product) return null;
    const [tour] = await this.withOptions([product]);
    return tour ?? null;
  }

  /** The tour as stored, to merge a change with and to record beside it. */
  current(productId: string, session: ClientSession) {
    if (!isValidObjectId(productId)) return null;
    return this.products.findOne({ _id: productId, deletedAt: null }).session(session).lean();
  }

  async categoryGroup(categoryId: string, session: ClientSession): Promise<string | null> {
    const found = await this.categories
      .findById(categoryId)
      .select('group')
      .session(session)
      .lean();
    return found?.group ?? null;
  }

  /** False when the tour was saved by someone else after `version` was read. */
  async update(
    productId: string,
    version: Date,
    changes: { set: Partial<Product>; unset: string[] },
    session: ClientSession,
  ): Promise<boolean> {
    const unset = Object.fromEntries(changes.unset.map((field) => [field, 1]));
    const updated = await this.products.updateOne(
      { _id: productId, deletedAt: null, updatedAt: version },
      { $set: changes.set, ...(changes.unset.length > 0 && { $unset: unset }) },
      { session },
    );
    return updated.matchedCount === 1;
  }

  async insertOptions(
    variants: object[],
    addons: object[],
    session: ClientSession,
  ): Promise<Stored<Variant>[]> {
    const made = await this.variants.create(variants, { session, ordered: true });
    if (addons.length > 0) await this.addons.create(addons, { session, ordered: true });
    return made.map((variant) => variant.toObject() as unknown as Stored<Variant>);
  }

  /** The record stays: bookings name it. False when there was nothing to delete. */
  async remove(productId: string, session: ClientSession): Promise<boolean> {
    if (!isValidObjectId(productId)) return false;
    const removed = await this.products.updateOne(
      { _id: productId, deletedAt: null },
      { $set: { deletedAt: new Date(), status: 'archived' } },
      { session },
    );
    return removed.matchedCount === 1;
  }

  /** Packages and extras of all these tours, in one query each. */
  private async withOptions(products: Stored<Product>[]): Promise<StoredTour[]> {
    const productId = { $in: products.map((product) => String(product._id)) };
    const [variants, addons] = await Promise.all([
      this.variants.find({ productId }).sort({ _id: 1 }).lean<Stored<Variant>[]>(),
      this.addons.find({ productId }).sort({ _id: 1 }).lean<Stored<Addon>[]>(),
    ]);
    return products.map((product) => ({
      product,
      variants: variants.filter((row) => row.productId === String(product._id)),
      addons: addons.filter((row) => row.productId === String(product._id)),
    }));
  }
}
