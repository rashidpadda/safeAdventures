import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Variant } from '../schemas';
import { withoutOrphans, type TypedRule } from './orphan-rules';
import { identifiedRules, unsharedRules, type StoredRule } from './price-rule-identity';

interface StoredPackage {
  _id: unknown;
  priceRules: StoredRule[];
  updatedAt?: Date;
}

/**
 * Repairs stored price rules: gives the older ones their id and version, renames ids that two rules
 * share (copies made in the earlier editor) and switches off rules left without a base price.
 * Safe to repeat.
 */
@Injectable()
export class PriceRuleBackfillService implements OnApplicationBootstrap {
  private readonly logger = new Logger(PriceRuleBackfillService.name);

  constructor(@InjectModel(Variant.name) private readonly variants: Model<Variant>) {}

  /** A failure must not stop the site: it is logged and tried again on the next boot. */
  async onApplicationBootstrap(): Promise<void> {
    try {
      const filled = await this.run();
      if (filled > 0) this.logger.log(`Filled price rules of ${filled} packages`);
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : 'Price rule backfill failed');
    }
  }

  /** Returns how many writes were made; one package may need more than one. */
  async run(): Promise<number> {
    return (
      (await this.fillMissing()) + (await this.renameShared()) + (await this.switchOffOrphans())
    );
  }

  private async switchOffOrphans(): Promise<number> {
    const ruled = await this.variants
      .find({ priceRules: { $elemMatch: { priority: { $gt: 0 }, isActive: { $ne: false } } } })
      .select('priceRules')
      .lean<StoredPackage[]>();
    const at = new Date();
    let written = 0;
    for (const stored of ruled) {
      const current = stored.priceRules as (StoredRule & TypedRule)[];
      const rules = withoutOrphans(current, at);
      if (rules.some((rule, index) => rule !== current[index])) {
        written += await this.replaceRules(stored, rules);
      }
    }
    return written;
  }

  private async fillMissing(): Promise<number> {
    const unfilled = await this.variants
      .find({ priceRules: { $elemMatch: { priority: { $gt: 0 }, id: null } } })
      .select('priceRules updatedAt')
      .lean<StoredPackage[]>();
    let filled = 0;
    for (const stored of unfilled) {
      const rules = identifiedRules(stored.priceRules, stored.updatedAt ?? new Date());
      filled += await this.replaceRules(stored, rules);
    }
    return filled;
  }

  private async renameShared(): Promise<number> {
    const shared = await this.variants.aggregate<{ _id: string; packages: unknown[] }>([
      { $unwind: '$priceRules' },
      { $match: { 'priceRules.id': { $type: 'string' } } },
      { $group: { _id: '$priceRules.id', uses: { $sum: 1 }, packages: { $addToSet: '$_id' } } },
      { $match: { uses: { $gt: 1 } } },
    ]);
    if (shared.length === 0) return 0;

    // Oldest first, so the original keeps the id and its copies are renamed.
    const holders = await this.variants
      .find({ _id: { $in: shared.flatMap((row) => row.packages) } })
      .sort({ _id: 1 })
      .select('priceRules')
      .lean<StoredPackage[]>();
    const taken = new Set<string>();
    const at = new Date();
    let renamed = 0;
    for (const stored of holders) {
      const rules = unsharedRules(stored.priceRules, taken, at);
      if (rules.some((rule, index) => rule !== stored.priceRules[index])) {
        renamed += await this.replaceRules(stored, rules);
      }
    }
    return renamed;
  }

  /** Writes only if the rules are still as read: another instance may have written them. */
  private async replaceRules({ _id, priceRules }: StoredPackage, rules: StoredRule[]) {
    const result = await this.variants.updateOne(
      { _id, priceRules },
      { $set: { priceRules: rules } },
      { timestamps: false },
    );
    return result.modifiedCount;
  }
}
