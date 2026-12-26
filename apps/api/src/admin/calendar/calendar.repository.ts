import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model } from 'mongoose';
import { Hold, Inventory, Product, Variant } from '../../schemas';

export interface CalendarPackage {
  _id: unknown;
  kind: 'shared' | 'private' | 'vip';
  slots: string[];
  capacity: number;
  cutoffMinutes: number;
  isActive?: boolean;
}

export interface StoredDeparture {
  variantId: string;
  date: string;
  slot: string;
  capacity: number;
  booked: number;
  partnerHold?: number;
  blocked: boolean;
  reason?: string;
  note?: string;
}

/** Seats or vehicles in carts that have not expired. */
export interface HeldDeparture {
  variantId: string;
  date: string;
  slot: string;
  qty: number;
}

export interface DateRange {
  from: string;
  to: string;
}

@Injectable()
export class CalendarRepository {
  constructor(
    @InjectModel(Product.name) private readonly products: Model<Product>,
    @InjectModel(Variant.name) private readonly variants: Model<Variant>,
    @InjectModel(Inventory.name) private readonly inventory: Model<Inventory>,
    @InjectModel(Hold.name) private readonly holds: Model<Hold>,
  ) {}

  async hasTour(productId: string): Promise<boolean> {
    if (!isValidObjectId(productId)) return false;
    return (await this.products.exists({ _id: productId, deletedAt: null })) !== null;
  }

  packagesOf(productId: string) {
    return this.variants
      .find({ productId })
      .sort({ _id: 1 })
      .select('kind slots capacity cutoffMinutes isActive')
      .lean<CalendarPackage[]>();
  }

  departures(variantIds: string[], { from, to }: DateRange) {
    return this.inventory
      .find({ variantId: { $in: variantIds }, date: { $gte: from, $lte: to } })
      .select('variantId date slot capacity booked partnerHold blocked reason note')
      .lean<StoredDeparture[]>();
  }

  async held(variantIds: string[], { from, to }: DateRange): Promise<HeldDeparture[]> {
    const groups = await this.holds.aggregate<{
      _id: { variantId: string; date: string; slot: string };
      qty: number;
    }>([
      {
        $match: {
          variantId: { $in: variantIds },
          date: { $gte: from, $lte: to },
          expiresAt: { $gt: new Date() },
        },
      },
      {
        $group: {
          _id: { variantId: '$variantId', date: '$date', slot: '$slot' },
          qty: { $sum: '$qty' },
        },
      },
    ]);
    return groups.map(({ _id, qty }) => ({ ..._id, qty }));
  }
}
