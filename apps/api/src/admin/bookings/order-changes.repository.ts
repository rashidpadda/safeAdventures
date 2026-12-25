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
}
