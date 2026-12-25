import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { StaffRole } from '@safeadventures/shared';
import { ClientSession, isValidObjectId, Model } from 'mongoose';
import { SiteSetting, User } from '../../schemas';
import { INVITE_PENDING } from './invite-pending';

const TEAM_LOCK_KEY = 'team';
/**
 * Owners who can sign in: not switched off, deleted, or still to accept their invitation. Admins
 * stored without a staff role are owners (OQ1).
 */
const ACTIVE_OWNER = {
  role: 'admin',
  isActive: { $ne: false },
  staffRole: { $in: ['owner', null] },
  passwordHash: { $nin: ['deleted', INVITE_PENDING] },
};

export interface StaffAccount {
  email: string;
  name: string;
  role: string;
  staffRole?: StaffRole;
  isActive?: boolean;
}

@Injectable()
export class StaffRepository {
  constructor(
    @InjectModel(User.name) private readonly users: Model<User>,
    @InjectModel(SiteSetting.name) private readonly settings: Model<SiteSetting>,
  ) {}

  /** The display names of these accounts, in one query. */
  async namesOf(userIds: string[]): Promise<Map<string, string>> {
    const ids = [...new Set(userIds)].filter((id) => isValidObjectId(id));
    const rows = await this.users
      .find({ _id: { $in: ids } })
      .select('name')
      .lean();
    return new Map(rows.map((row) => [String(row._id), row.name]));
  }

  /** Call before the transaction: two transactions cannot both create the lock. */
  async ensureTeamLock(): Promise<void> {
    await this.settings.updateOne(
      { key: TEAM_LOCK_KEY },
      { $setOnInsert: { data: { changes: 0 } } },
      { upsert: true },
    );
  }

  /**
   * Writes the one team lock, so two transactions changing who the owners are conflict and the
   * later one runs again, seeing what the first did.
   */
  async lockTeam(session: ClientSession): Promise<void> {
    await this.settings.updateOne(
      { key: TEAM_LOCK_KEY },
      { $inc: { 'data.changes': 1 } },
      { session },
    );
  }

  async isOnlyActiveOwner(userId: string, session: ClientSession): Promise<boolean> {
    const owners = await this.users
      .find(ACTIVE_OWNER)
      .select('_id')
      .limit(2)
      .session(session)
      .lean();
    return owners.length === 1 && String(owners[0]._id) === userId;
  }

  /** What the guard needs to know about an account, as it is stored now. */
  async findAccount(userId: string): Promise<StaffAccount | null> {
    if (!isValidObjectId(userId)) return null;
    return this.users
      .findById(userId)
      .select('email name role staffRole isActive')
      .lean<StaffAccount>();
  }
}
