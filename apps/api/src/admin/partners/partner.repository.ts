import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { PartnerStatus } from '@safeadventures/shared';
import type { ClientSession } from 'mongoose';
import { isValidObjectId, Model, Types } from 'mongoose';
import { PartnerApplication } from '../../schemas';

/** Unpaged lists are capped (BACKEND_PLAN §6). */
const LIST_CAP = 200;
/** An approved or rejected application is final. */
const OPEN: PartnerStatus[] = ['pending', 'info_requested'];

export interface StoredApplication {
  _id: Types.ObjectId;
  companyName: string;
  licenceNo: string;
  email: string;
  phone: string;
  message: string;
  status: string;
  createdAt: Date;
  decidedAt?: Date;
  decidedBy?: string;
  note?: string;
}

export interface Decision {
  status: PartnerStatus;
  decidedBy: string;
  note?: string;
}

@Injectable()
export class PartnerRepository {
  constructor(
    @InjectModel(PartnerApplication.name)
    private readonly applications: Model<PartnerApplication>,
  ) {}

  list() {
    return this.applications
      .find()
      .sort({ createdAt: -1, _id: -1 })
      .limit(LIST_CAP)
      .lean<StoredApplication[]>();
  }

  async find(applicationId: string, session: ClientSession): Promise<StoredApplication | null> {
    if (!isValidObjectId(applicationId)) return null;
    return this.applications.findById(applicationId).session(session).lean<StoredApplication>();
  }

  /** Null when the application is already final. */
  decide(applicationId: string, decision: Decision, session: ClientSession) {
    return this.applications
      .findOneAndUpdate(
        { _id: applicationId, status: { $in: OPEN } },
        { $set: { ...decision, decidedAt: new Date() } },
        { session, new: true },
      )
      .lean<StoredApplication>();
  }
}
