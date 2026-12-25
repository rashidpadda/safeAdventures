import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { StaffRole } from '@safeadventures/shared';
import { isValidObjectId, Model } from 'mongoose';
import { User } from '../../schemas';

export interface StaffAccount {
  email: string;
  name: string;
  role: string;
  staffRole?: StaffRole;
  isActive?: boolean;
}

@Injectable()
export class StaffRepository {
  constructor(@InjectModel(User.name) private readonly users: Model<User>) {}

  /** What the guard needs to know about an account, as it is stored now. */
  async findAccount(userId: string): Promise<StaffAccount | null> {
    if (!isValidObjectId(userId)) return null;
    return this.users
      .findById(userId)
      .select('email name role staffRole isActive')
      .lean<StaffAccount>();
  }
}
