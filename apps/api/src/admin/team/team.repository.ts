import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { StaffRole, UpdateMemberRequest } from '@safeadventures/shared';
import type { ClientSession } from 'mongoose';
import { isValidObjectId, Model } from 'mongoose';
import { User } from '../../schemas';

/** Unpaged lists are capped (BACKEND_PLAN §6). */
const LIST_CAP = 200;
const FIELDS = 'email name staffRole isActive passwordHash invitedAt';

export interface StoredMember {
  _id: unknown;
  email: string;
  name: string;
  staffRole?: StaffRole;
  isActive?: boolean;
  passwordHash: string;
  invitedAt?: Date;
}

export interface NewMember {
  email: string;
  name: string;
  staffRole: StaffRole;
  passwordHash: string;
  invitedAt: Date;
  resetTokenHash: string;
  resetTokenExpiresAt: Date;
}

@Injectable()
export class TeamRepository {
  constructor(@InjectModel(User.name) private readonly users: Model<User>) {}

  list() {
    return this.users
      .find({ role: 'admin' })
      .select(FIELDS)
      .sort({ createdAt: -1, _id: -1 })
      .limit(LIST_CAP)
      .lean<StoredMember[]>();
  }

  /** Any account, a customer's included: an email signs in to one of them only. */
  async isEmailTaken(email: string, session: ClientSession): Promise<boolean> {
    return (await this.users.exists({ email }).session(session)) !== null;
  }

  /** Staff only: a customer is not a member. */
  async find(memberId: string, session: ClientSession): Promise<StoredMember | null> {
    if (!isValidObjectId(memberId)) return null;
    return this.users
      .findOne({ _id: memberId, role: 'admin' })
      .select(FIELDS)
      .session(session)
      .lean<StoredMember>();
  }

  /** Switching a member off also ends their session and any link mailed to them. */
  async update(
    memberId: string,
    change: UpdateMemberRequest,
    session: ClientSession,
  ): Promise<void> {
    const revoked = change.isActive === false && {
      refreshTokenHash: null,
      resetTokenHash: null,
      resetTokenExpiresAt: null,
    };
    await this.users.updateOne({ _id: memberId }, { $set: { ...change, ...revoked } }, { session });
  }

  async insert(member: NewMember, session: ClientSession): Promise<StoredMember> {
    const [made] = await this.users.create([{ ...member, role: 'admin' }], { session });
    return made!.toObject() as unknown as StoredMember;
  }
}
