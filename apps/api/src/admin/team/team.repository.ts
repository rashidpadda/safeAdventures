import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { StaffRole } from '@safeadventures/shared';
import type { ClientSession } from 'mongoose';
import { Model } from 'mongoose';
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

  async insert(member: NewMember, session: ClientSession): Promise<StoredMember> {
    const [made] = await this.users.create([{ ...member, role: 'admin' }], { session });
    return made!.toObject() as unknown as StoredMember;
  }
}
