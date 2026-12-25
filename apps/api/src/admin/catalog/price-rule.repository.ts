/** The rules above a package's base prices. They are stored inside the package. */
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, isValidObjectId, Model, Types } from 'mongoose';
import { Product, Variant } from '../../schemas';

export interface StoredPriceRule {
  id?: string;
  updatedAt?: Date;
  paxType: string;
  amountMinor?: number;
  percent?: number;
  validFrom?: string;
  validTo?: string;
  daysOfWeek?: number[];
  leadDays?: number;
  priority: number;
  isActive?: boolean;
}

export interface RuledPackage {
  _id: Types.ObjectId;
  productId: string;
  updatedAt: Date;
  priceRules: StoredPriceRule[];
}

@Injectable()
export class PriceRuleRepository {
  constructor(
    @InjectModel(Product.name) private readonly products: Model<Product>,
    @InjectModel(Variant.name) private readonly variants: Model<Variant>,
  ) {}

  /** A package of a tour that is not deleted; null otherwise. */
  async find(variantId: string, session?: ClientSession): Promise<RuledPackage | null> {
    if (!isValidObjectId(variantId)) return null;
    const variant = await this.variants
      .findById(variantId)
      .select('productId updatedAt priceRules')
      .session(session ?? null)
      .lean<RuledPackage>();
    if (!variant) return null;
    const tour = await this.products
      .exists({ _id: variant.productId, deletedAt: null })
      .session(session ?? null);
    return tour ? variant : null;
  }

  /** The package's own version is left alone: its fields did not change. */
  async save(
    variantId: string,
    priceRules: StoredPriceRule[],
    session: ClientSession,
  ): Promise<void> {
    await this.variants.updateOne(
      { _id: variantId },
      { $set: { priceRules } },
      { session, timestamps: false },
    );
  }
}
