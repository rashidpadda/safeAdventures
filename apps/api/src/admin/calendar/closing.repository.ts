import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { ClientSession } from 'mongoose';
import { Model, Types } from 'mongoose';
import { Inventory, Order, Variant } from '../../schemas';
import type { DateRange } from './calendar.repository';

export interface BookedOrder {
  _id: Types.ObjectId;
  reference: string;
  items: {
    productId: string;
    date: string;
    pax: { adult: number; child: number; infant: number };
  }[];
}

@Injectable()
export class ClosingRepository {
  constructor(
    @InjectModel(Variant.name) private readonly variants: Model<Variant>,
    @InjectModel(Inventory.name) private readonly inventory: Model<Inventory>,
    @InjectModel(Order.name) private readonly orders: Model<Order>,
  ) {}

  /**
   * Writes the departures a closing or opening touches, so a checkout reading them meanwhile
   * collides and runs again. Without `productId`, every tour's.
   */
  async stamp(dates: string[], session: ClientSession, productId?: string): Promise<void> {
    const packages =
      productId && (await this.variants.find({ productId }).select('_id').session(session).lean());
    await this.inventory.updateMany(
      {
        date: { $in: dates },
        ...(packages && { variantId: { $in: packages.map((entry) => String(entry._id)) } }),
      },
      { $set: { closureStamp: new Date() } },
      { session },
    );
  }

  /** Paid and confirmed bookings with a trip in the range; `productIds` narrows the trips. */
  bookingsIn({ from, to }: DateRange, productIds?: string[]): Promise<BookedOrder[]> {
    return this.orders
      .find({
        status: { $in: ['paid', 'confirmed'] },
        lastTripDate: { $gte: from },
        firstTripDate: { $lte: to },
        items: {
          $elemMatch: {
            date: { $gte: from, $lte: to },
            ...(productIds && { productId: { $in: productIds } }),
          },
        },
      })
      .sort({ firstTripDate: 1, _id: 1 })
      .select('reference items.productId items.date items.pax')
      .lean<BookedOrder[]>();
  }
}
