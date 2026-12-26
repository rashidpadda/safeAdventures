/** Keeps a package's coming departures in step with it, leaving what was set by hand. */
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model } from 'mongoose';
import { Inventory } from '../../schemas';

export interface Stock {
  slots: string[];
  capacity: number;
  cutoffMinutes: number;
}

/** Departures whose capacity is still the package's to change. */
const NOT_STAFF_SET = { capacitySet: { $ne: true } };

@Injectable()
export class VariantStockRepository {
  constructor(@InjectModel(Inventory.name) private readonly inventory: Model<Inventory>) {}

  /** True when a coming departure that would move to `capacity` has more than that taken. */
  async isBelowTaken(
    variantId: string,
    from: string,
    { previous, capacity }: { previous: number; capacity: number },
    session: ClientSession,
  ): Promise<boolean> {
    const taken = { $add: ['$booked', '$held', { $ifNull: ['$partnerHold', 0] }] };
    const found = await this.inventory
      .exists({
        variantId,
        date: { $gte: from },
        capacity: previous,
        ...NOT_STAFF_SET,
        $expr: { $gt: [taken, capacity] },
      })
      .session(session);
    return Boolean(found);
  }

  async apply(
    variantId: string,
    from: string,
    { before, after }: { before: Stock; after: Stock },
    session: ClientSession,
  ): Promise<void> {
    const coming = { variantId, date: { $gte: from } };
    // A figure staff set, or one that differs from the package's, stays.
    for (const field of ['capacity', 'cutoffMinutes'] as const) {
      if (before[field] === after[field]) continue;
      const kept = field === 'capacity' ? NOT_STAFF_SET : {};
      await this.inventory.updateMany(
        { ...coming, ...kept, [field]: before[field] },
        { $set: { [field]: after[field] } },
        { session },
      );
    }
    const removed = before.slots.filter((slot) => !after.slots.includes(slot));
    if (removed.length > 0)
      await this.retire({ ...coming, slot: { $in: removed } }, after, session);
    const added = after.slots.filter((slot) => !before.slots.includes(slot));
    if (added.length > 0) {
      await this.inventory.updateMany(
        { ...coming, slot: { $in: added }, retired: true },
        { $set: { blocked: false }, $unset: { retired: 1 } },
        { session },
      );
    }
  }

  /**
   * Untouched empty departures go. Ones with guests or anything set by hand close, marked so the
   * time can be opened again with what they held.
   */
  private async retire(where: object, stock: Stock, session: ClientSession): Promise<void> {
    const open = { ...where, blocked: false };
    const untouched = {
      ...NOT_STAFF_SET,
      booked: 0,
      held: 0,
      partnerHold: { $in: [0, null] },
      note: null,
      reason: null,
      capacity: stock.capacity,
      cutoffMinutes: stock.cutoffMinutes,
    };
    await this.inventory.deleteMany({ ...open, ...untouched }, { session });
    await this.inventory.updateMany(open, { $set: { blocked: true, retired: true } }, { session });
  }
}
