/** Reads and writes of tours with their packages and extras. */
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model, Types } from 'mongoose';
import { Addon, Product, Variant } from '../../schemas';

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
  ) {}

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
