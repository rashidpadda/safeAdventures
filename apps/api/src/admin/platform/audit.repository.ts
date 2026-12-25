import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { AuditEntity } from '@safeadventures/shared';
import { ClientSession, Model } from 'mongoose';
import { AuditLog } from '../../schemas';

/** An entry as it is stored. */
export interface NewAuditLog {
  actorId: string;
  action: string;
  entityType: AuditEntity;
  entityId: string;
  meta?: Record<string, unknown>;
}

@Injectable()
export class AuditRepository {
  constructor(@InjectModel(AuditLog.name) private readonly logs: Model<AuditLog>) {}

  async insert(entry: NewAuditLog, session: ClientSession): Promise<void> {
    await this.logs.create([entry], { session });
  }
}
