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
    const taken = { $add: ['$booked', '$held'] };
    const found = await this.inventory
      .exists({
        variantId,
        date: { $gte: from },
        capacity: previous,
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
    // A day whose figure differs from the package's was set by hand, and stays.
    for (const field of ['capacity', 'cutoffMinutes'] as const) {
      if (before[field] === after[field]) continue;
      await this.inventory.updateMany(
        { ...coming, [field]: before[field] },
        { $set: { [field]: after[field] } },
        { session },
      );
    }
    const removed = before.slots.filter((slot) => !after.slots.includes(slot));
    if (removed.length > 0) await this.retire({ ...coming, slot: { $in: removed } }, session);
    const added = after.slots.filter((slot) => !before.slots.includes(slot));
    if (added.length > 0) {
      await this.inventory.updateMany(
        { ...coming, slot: { $in: added }, retired: true },
        { $set: { blocked: false }, $unset: { retired: 1 } },
        { session },
      );
    }
  }

  /** Empty departures go; ones with guests close, marked so the time can be opened again. */
  private async retire(where: object, session: ClientSession): Promise<void> {
    const open = { ...where, blocked: false };
    await this.inventory.deleteMany({ ...open, booked: 0, held: 0 }, { session });
    await this.inventory.updateMany(open, { $set: { blocked: true, retired: true } }, { session });
  }
}
