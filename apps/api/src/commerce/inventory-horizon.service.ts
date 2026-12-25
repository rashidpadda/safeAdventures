import { Injectable, Logger } from '@nestjs/common';
import { countSchema, gulfDate, slotSchema } from '@safeadventures/shared';
import { z } from 'zod';
import {
  InventoryHorizonRepository,
  type HorizonFill,
  type NewSlot,
  type StockedVariant,
} from './inventory-horizon.repository';

/** Rows sent to the database in one write. */
const WRITE_BATCH = 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
/** What a stored package needs before rows can be made from it. */
const stockSchema = z.object({
  slots: z.array(slotSchema),
  capacity: countSchema,
  cutoffMinutes: countSchema,
});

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

function covers(done: HorizonFill | null, wanted: HorizonFill): boolean {
  return done?.day === wanted.day && done.horizonDays >= wanted.horizonDays;
}

/** Keeps every departure bookable for `horizonDays` ahead. */
@Injectable()
export class InventoryHorizonService {
  private readonly logger = new Logger(InventoryHorizonService.name);
  /** The last fill this process knows is complete, so a warm instance needs no read. */
  private known: HorizonFill | null = null;
  /** Fills under way, by day and horizon, shared by concurrent callers. */
  private readonly running = new Map<string, Promise<void>>();

  constructor(private readonly repository: InventoryHorizonRepository) {}

  /** Fills at most once per Gulf day across instances, and again if the horizon is raised. */
  ensureCurrent(now: Date, horizonDays: number): Promise<void> {
    const wanted = { day: gulfDate(now), horizonDays };
    if (covers(this.known, wanted)) return Promise.resolve();
    const key = `${wanted.day}/${horizonDays}`;
    let run = this.running.get(key);
    if (!run) {
      run = this.fillOnce(now, wanted).finally(() => this.running.delete(key));
      this.running.set(key, run);
    }
    return run;
  }

  /** For requests: a failed fill is logged, and the caller reads what is stored. */
  async ensureCurrentOrLog(now: Date, horizonDays: number): Promise<void> {
    try {
      await this.ensureCurrent(now, horizonDays);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.error(`Inventory horizon fill failed: ${reason}`);
    }
  }

  /**
   * Adds the missing days and returns how many rows were inserted. A failed write does not stop the
   * others; the first failure is thrown once all have been tried.
   */
  async fill(now: Date, horizonDays: number): Promise<number> {
    const dates = gulfDates(now, horizonDays);
    let added = 0;
    const failures: unknown[] = [];
    for await (const variants of this.repository.variantBatches()) {
      added += await this.insertFor(variants, dates, failures);
    }
    if (failures.length > 0) throw failures[0];
    return added;
  }

  /** The departures of packages made or changed just now: the day's fill may already have run. */
  async fillPackages(variants: StockedVariant[], now: Date, horizonDays: number): Promise<number> {
    const failures: unknown[] = [];
    const added = await this.insertFor(variants, gulfDates(now, horizonDays), failures);
    if (failures.length > 0) throw failures[0];
    return added;
  }

  private async insertFor(
    variants: StockedVariant[],
    dates: string[],
    failures: unknown[],
  ): Promise<number> {
    let added = 0;
    const rows = this.usable(variants).flatMap((variant) => slotsFor(variant, dates));
    for (let start = 0; start < rows.length; start += WRITE_BATCH) {
      try {
        added += await this.repository.insertMissing(rows.slice(start, start + WRITE_BATCH));
      } catch (error) {
        failures.push(error);
      }
    }
    return added;
  }

  /** A package stored wrongly is left out, so it cannot stop the others from being filled. */
  private usable(variants: StockedVariant[]): StockedVariant[] {
    return variants.filter((variant) => {
      const isUsable = stockSchema.safeParse(variant).success;
      if (!isUsable) this.logger.warn(`Package ${variant._id} has bad stock settings: not filled`);
      return isUsable;
    });
  }

  /** Recorded only after the fill succeeds, so a failed one is tried again. */
  private async fillOnce(now: Date, wanted: HorizonFill): Promise<void> {
    const stored = await this.repository.lastFill();
    if (stored && covers(stored, wanted)) {
      this.known = stored;
      return;
    }
    await this.fill(now, wanted.horizonDays);
    await this.repository.markFilled(wanted);
    this.known = wanted;
  }
}
