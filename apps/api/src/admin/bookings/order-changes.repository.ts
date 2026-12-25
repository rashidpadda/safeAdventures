import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, isValidObjectId, Model } from 'mongoose';
import { Order } from '../../schemas';

export interface StoredNote {
  at: string;
  text: string;
  author: string;
}

/** Staff edits of a booking that move no money and no seats. */
export interface PickupFields {
  pickup: string;
  requests: string;
}

@Injectable()
export class OrderChangesRepository {
  constructor(@InjectModel(Order.name) private readonly orders: Model<Order>) {}

  /** False when there is no such booking. */
  async addNote(orderId: string, note: StoredNote, session: ClientSession): Promise<boolean> {
    if (!isValidObjectId(orderId)) return false;
    const added = await this.orders.updateOne(
      { _id: orderId },
      { $push: { notes: note } },
      { session },
    );
    return added.matchedCount === 1;
  }

  /** What is stored, to record beside the change. Null when there is no such booking. */
  async pickupOf(orderId: string, session: ClientSession): Promise<PickupFields | null> {
    if (!isValidObjectId(orderId)) return null;
    const order = await this.orders
      .findById(orderId)
      .select('pickup requests')
      .session(session)
      .lean();
    return order ? { pickup: order.pickup ?? '', requests: order.requests ?? '' } : null;
  }

  /** The new version of the booking, or null when it is no longer the one that was read. */
  async setPickup(
    orderId: string,
    fields: PickupFields,
    readAt: Date,
    session: ClientSession,
  ): Promise<Date | null> {
    const updated = await this.orders
      .findOneAndUpdate(
        { _id: orderId, updatedAt: readAt },
        { $set: fields },
        { session, new: true },
      )
      .select('updatedAt')
      .lean<{ updatedAt: Date }>();
    return updated?.updatedAt ?? null;
  }
}
