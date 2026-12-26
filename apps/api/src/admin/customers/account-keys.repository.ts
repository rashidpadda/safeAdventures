import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User } from '../../schemas';

export interface UnkeyedAccount {
  _id: Types.ObjectId;
  email: string;
}

@Injectable()
export class AccountKeysRepository {
  constructor(@InjectModel(User.name) private readonly users: Model<User>) {}

  unkeyed(limit: number): Promise<UnkeyedAccount[]> {
    return this.users
      .find({ role: 'customer', customerKey: null })
      .limit(limit)
      .select('email')
      .lean<UnkeyedAccount[]>();
  }

  /** `updatedAt` is left alone: nothing about the account changed. */
  async setKeys(accounts: { id: Types.ObjectId; customerKey: string }[]): Promise<number> {
    const result = await this.users.bulkWrite(
      accounts.map(({ id, customerKey }) => ({
        updateOne: { filter: { _id: id }, update: { $set: { customerKey } }, timestamps: false },
      })),
      { ordered: false },
    );
    return result.modifiedCount;
  }
}
