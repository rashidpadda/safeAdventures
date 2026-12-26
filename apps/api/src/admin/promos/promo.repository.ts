import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { ClientSession } from 'mongoose';
import { isValidObjectId, Model, Types } from 'mongoose';
import { Promo } from '../../schemas';

/** Unpaged lists are capped (BACKEND_PLAN §6). */
const LIST_CAP = 200;

/** As stored; rows written before the newer rules lack their fields. */
export interface StoredPromoRecord {
  _id: Types.ObjectId;
  code: string;
  type: string;
  value: number;
  minSpendMinor?: number;
  usageLimit: number;
  usedCount?: number;
  validFrom?: string;
  validTo?: string;
  isActive?: boolean;
  productSlugs?: string[];
  perGuestLimit?: number | null;
  isFirstBookingOnly?: boolean;
  minPax?: number;
  updatedAt?: Date;
}

export interface PromoWrite {
  set: Partial<Omit<StoredPromoRecord, '_id' | 'code' | 'usedCount' | 'updatedAt'>>;
  unset: ('validFrom' | 'validTo')[];
}

@Injectable()
export class PromoRepository {
  constructor(@InjectModel(Promo.name) private readonly promos: Model<Promo>) {}

  /** An ObjectId carries its creation time, so old rows sort with the new ones. */
  list() {
    return this.promos.find().sort({ _id: -1 }).limit(LIST_CAP).lean<StoredPromoRecord[]>();
  }

  async find(promoId: string, session: ClientSession): Promise<StoredPromoRecord | null> {
    if (!isValidObjectId(promoId)) return null;
    return this.promos.findById(promoId).session(session).lean<StoredPromoRecord>();
  }

  async insert(
    promo: PromoWrite['set'] & { code: string },
    session: ClientSession,
  ): Promise<StoredPromoRecord> {
    const [made] = await this.promos.create([promo], { session });
    return made!.toObject() as unknown as StoredPromoRecord;
  }

  /** Null when the new limit is below the uses taken. */
  update(promoId: Types.ObjectId, { set, unset }: PromoWrite, session: ClientSession) {
    const notBelowUsed =
      set.usageLimit === undefined ? {} : { usedCount: { $not: { $gt: set.usageLimit } } };
    return this.promos
      .findOneAndUpdate(
        { _id: promoId, ...notBelowUsed },
        {
          $set: set,
          ...(unset.length > 0 && { $unset: Object.fromEntries(unset.map((key) => [key, 1])) }),
        },
        { session, new: true },
      )
      .lean<StoredPromoRecord>();
  }
}
