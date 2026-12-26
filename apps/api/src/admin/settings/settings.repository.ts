import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { BusinessSettings, SiteSettings } from '@safeadventures/shared';
import type { ClientSession } from 'mongoose';
import { Model } from 'mongoose';
import { SiteSetting } from '../../schemas';

const KEY = 'site';

export interface StoredSite {
  data?: Partial<SiteSettings>;
  /** Kept apart from `data`, which a save replaces and the public reads. */
  business?: BusinessSettings;
  updatedAt?: Date;
}

@Injectable()
export class SettingsRepository {
  constructor(@InjectModel(SiteSetting.name) private readonly settings: Model<SiteSetting>) {}

  find(session?: ClientSession): Promise<StoredSite | null> {
    return this.settings
      .findOne({ key: KEY })
      .session(session ?? null)
      .lean<StoredSite>();
  }

  /** `business` is written only when given. */
  async save(
    change: { data: SiteSettings; business?: BusinessSettings },
    session: ClientSession,
  ): Promise<void> {
    await this.settings.updateOne({ key: KEY }, { $set: change }, { upsert: true, session });
  }
}
