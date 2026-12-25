/** A tour's extras. Nothing is deleted: past bookings name them. */
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, isValidObjectId, Model, Types } from 'mongoose';
import { Addon } from '../../schemas';

export type StoredAddon = Addon & { _id: Types.ObjectId };

@Injectable()
export class AddonRepository {
  constructor(@InjectModel(Addon.name) private readonly addons: Model<Addon>) {}

  async slugsOf(productId: string, session: ClientSession): Promise<string[]> {
    const rows = await this.addons.find({ productId }).select('slug').session(session).lean();
    return rows.map((row) => row.slug);
  }

  async insert(addon: object, session: ClientSession): Promise<StoredAddon> {
    const [made] = await this.addons.create([addon], { session });
    return made!.toObject() as unknown as StoredAddon;
  }

  /** Null when the tour has no such extra. */
  async update(
    productId: string,
    addonId: string,
    set: object,
    session: ClientSession,
  ): Promise<StoredAddon | null> {
    if (!isValidObjectId(addonId)) return null;
    return this.addons
      .findOneAndUpdate({ _id: addonId, productId }, { $set: set }, { new: true, session })
      .lean<StoredAddon>();
  }
}
