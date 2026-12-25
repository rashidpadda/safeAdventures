/** Writes of a tour's packages, and the tour figures that follow from them. */
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, isValidObjectId, Model, Types } from 'mongoose';
import { ON_SALE } from '../../catalog/on-sale';
import { Product, Variant } from '../../schemas';

export type StoredPackage = Variant & { _id: Types.ObjectId; updatedAt: Date };

@Injectable()
export class VariantRepository {
  constructor(
    @InjectModel(Product.name) private readonly products: Model<Product>,
    @InjectModel(Variant.name) private readonly variants: Model<Variant>,
  ) {}

  /**
   * Writes the tour first, so two changes to its packages wait for each other. False when there
   * is no such tour.
   */
  async claimTour(productId: string, session: ClientSession): Promise<boolean> {
    if (!isValidObjectId(productId)) return false;
    const claimed = await this.products.updateOne(
      { _id: productId, deletedAt: null },
      { $currentDate: { updatedAt: true } },
      { session, timestamps: false },
    );
    return claimed.matchedCount === 1;
  }

  async isPublished(productId: string, session: ClientSession): Promise<boolean> {
    const found = await this.products
      .exists({ _id: productId, status: 'published' })
      .session(session);
    return found !== null;
  }

  async slugsOf(productId: string, session: ClientSession): Promise<string[]> {
    const rows = await this.variants.find({ productId }).select('slug').session(session).lean();
    return rows.map((row) => row.slug);
  }

  async insert(variant: object, session: ClientSession): Promise<StoredPackage> {
    const [made] = await this.variants.create([variant], { session });
    return made!.toObject() as unknown as StoredPackage;
  }

  find(productId: string, variantId: string, session: ClientSession) {
    if (!isValidObjectId(variantId)) return null;
    return this.variants
      .findOne({ _id: variantId, productId })
      .session(session)
      .lean<StoredPackage>();
  }

  async update(variantId: string, set: object, session: ClientSession): Promise<StoredPackage> {
    const updated = await this.variants
      .findByIdAndUpdate(variantId, { $set: set }, { new: true, session })
      .lean<StoredPackage>();
    return updated!;
  }

  onSaleOf(productId: string, session: ClientSession) {
    return this.variants
      .find({ productId, ...ON_SALE })
      .select('priceRules')
      .session(session)
      .lean();
  }

  async setFromPrice(productId: string, fromPriceMinor: number, session: ClientSession) {
    await this.products.updateOne({ _id: productId }, { $set: { fromPriceMinor } }, { session });
  }
}
