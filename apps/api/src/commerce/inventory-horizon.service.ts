import { Injectable } from '@nestjs/common';
import { gulfDate } from '@safeadventures/shared';
import {
  InventoryHorizonRepository,
  type NewSlot,
  type StockedVariant,
} from './inventory-horizon.repository';

/** Rows sent to the database in one write. */
const WRITE_BATCH = 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Today and the days after it in Gulf time, which has no daylight saving. */
function gulfDates(now: Date, count: number): string[] {
  return Array.from({ length: count }, (_, day) =>
    gulfDate(new Date(now.getTime() + day * DAY_MS)),
  );
}

function slotsFor(variant: StockedVariant, dates: string[]): NewSlot[] {
  const variantId = String(variant._id);
  const { capacity, cutoffMinutes } = variant;
  return dates.flatMap((date) =>
    variant.slots.map((slot) => ({ variantId, date, slot, capacity, cutoffMinutes })),
  );
}

/** Keeps every departure bookable for `horizonDays` ahead. */
@Injectable()
export class InventoryHorizonService {
  constructor(private readonly repository: InventoryHorizonRepository) {}

  /** Adds the missing days and returns how many rows were inserted. */
  async fill(now: Date, horizonDays: number): Promise<number> {
    const dates = gulfDates(now, horizonDays);
    let added = 0;
    for await (const variants of this.repository.variantBatches()) {
      const rows = variants.flatMap((variant) => slotsFor(variant, dates));
      for (let start = 0; start < rows.length; start += WRITE_BATCH) {
        added += await this.repository.insertMissing(rows.slice(start, start + WRITE_BATCH));
      }
    }
    return added;
  }
}
