import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { ClientSession } from 'mongoose';
import { Model } from 'mongoose';
import { Inventory } from '../../schemas';
import type { Departure } from './departures';

export interface DepartureKey {
  variantId: string;
  date: string;
  slot: string;
}

export interface SlotFigures {
  capacity?: number;
  partnerHold?: number;
}

@Injectable()
export class DayRepository {
  constructor(@InjectModel(Inventory.name) private readonly inventory: Model<Inventory>) {}

  /** Stores the departures that are not stored yet, so a change has a row to stay on. */
  async ensure(date: string, departures: Departure[], session: ClientSession): Promise<void> {
    if (departures.length === 0) return;
    await this.inventory.bulkWrite(
      departures.map(({ variantId, slot, capacity, cutoffMinutes }) => ({
        updateOne: {
          filter: { variantId, date, slot },
          update: {
            $setOnInsert: { capacity, cutoffMinutes, booked: 0, held: 0, blocked: false },
          },
          upsert: true,
        },
      })),
      { session },
    );
  }

  async has(where: DepartureKey, session: ClientSession): Promise<boolean> {
    return (await this.inventory.exists({ ...where }).session(session)) !== null;
  }

  async setHeld(where: DepartureKey, held: number, session: ClientSession): Promise<void> {
    await this.inventory.updateOne(where, { $set: { held } }, { session });
  }

  /** False when what is taken would no longer fit; nothing is written then. */
  async setFigures(
    where: DepartureKey,
    { capacity, partnerHold }: SlotFigures,
    session: ClientSession,
  ): Promise<boolean> {
    const kept = partnerHold ?? { $ifNull: ['$partnerHold', 0] };
    const result = await this.inventory.updateOne(
      {
        ...where,
        $expr: { $gte: [capacity ?? '$capacity', { $add: ['$booked', '$held', kept] }] },
      },
      {
        $set: {
          ...(capacity !== undefined && { capacity, capacitySet: true }),
          ...(partnerHold !== undefined && { partnerHold }),
        },
      },
      { session },
    );
    return result.matchedCount === 1;
  }

  /** The drivers' note, on every departure on sale that day; `null` clears it. */
  async setNote(
    date: string,
    departures: Departure[],
    note: string | null,
    session: ClientSession,
  ): Promise<void> {
    if (departures.length === 0) return;
    const where = { date, $or: departures.map(({ variantId, slot }) => ({ variantId, slot })) };
    const update = note === null ? { $unset: { note: 1 } } : { $set: { note } };
    await this.inventory.updateMany(where, update, { session });
  }
}
