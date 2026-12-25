/** Who travels on a day: paid and confirmed bookings with a trip on it. */
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Order } from '../../schemas';

export interface StoredManifestOrder {
  _id: Types.ObjectId;
  reference: string;
  pickup?: string;
  contact: { name: string; phone: string };
  items: {
    title: { en: string };
    variantName: { en: string };
    date: string;
    slot: string;
    pax: { adult: number; child: number; infant: number };
  }[];
}

@Injectable()
export class ManifestRepository {
  constructor(@InjectModel(Order.name) private readonly orders: Model<Order>) {}

  ordersOn(date: string): Promise<StoredManifestOrder[]> {
    return this.orders
      .find({
        status: { $in: ['paid', 'confirmed'] },
        lastTripDate: { $gte: date },
        firstTripDate: { $lte: date },
        'items.date': date,
      })
      .sort({ 'contact.name': 1, _id: 1 })
      .select(
        'reference pickup contact.name contact.phone items.title items.variantName items.date ' +
          'items.slot items.pax',
      )
      .lean<StoredManifestOrder[]>();
  }
}
