import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Variant } from '../schemas';
import { identifiedRules, type StoredRule } from './price-rule-identity';

/** Gives rules stored before the admin screens their id and version. Safe to repeat. */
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

  async run(): Promise<number> {
    const unfilled = await this.variants
      .find({ priceRules: { $elemMatch: { priority: { $gt: 0 }, id: null } } })
      .select('priceRules updatedAt')
      .lean<{ _id: unknown; priceRules: StoredRule[]; updatedAt?: Date }[]>();
    let filled = 0;
    for (const { _id, priceRules, updatedAt } of unfilled) {
      const rules = identifiedRules(priceRules, updatedAt ?? new Date());
      // Only if the rules are still as read: another instance may have filled them.
      const result = await this.variants.updateOne(
        { _id, priceRules },
        { $set: { priceRules: rules } },
        { timestamps: false },
      );
      filled += result.modifiedCount;
    }
    return filled;
  }
}
