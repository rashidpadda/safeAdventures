import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { AuditEntity } from '@safeadventures/shared';
import { ClientSession, Model, Types } from 'mongoose';
import { AuditLog } from '../../schemas';
import { containing } from './pagination';

/** An entry as it is stored. */
export interface NewAuditLog {
  actorId: string;
  action: string;
  entityType: AuditEntity;
  entityId: string;
  meta?: Record<string, unknown>;
}

export interface StoredAuditLog extends Omit<NewAuditLog, 'entityType'> {
  _id: Types.ObjectId;
  entityType: string;
  createdAt: Date;
}

export interface AuditFilter {
  entityType?: AuditEntity;
  entityId?: string;
  actorId?: string;
  /** Part of the action, such as "update". */
  q?: string;
}

@Injectable()
export class AuditRepository {
  constructor(@InjectModel(AuditLog.name) private readonly logs: Model<AuditLog>) {}

  async insert(entry: NewAuditLog, session: ClientSession): Promise<void> {
    await this.logs.create([entry], { session });
  }

  async list(
    { q, ...exact }: AuditFilter,
    sort: Record<string, 1 | -1>,
    { skip, limit }: { skip: number; limit: number },
  ): Promise<{ rows: StoredAuditLog[]; total: number }> {
    // Absent filters are left out: `{ actorId: undefined }` would match nothing.
    const given = Object.fromEntries(Object.entries(exact).filter(([, value]) => value));
    const filter = { ...given, ...(q && { action: containing(q) }) };
    const [rows, total] = await Promise.all([
      this.logs
        .find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .select('actorId action entityType entityId meta createdAt')
        .lean<StoredAuditLog[]>(),
      this.logs.countDocuments(filter),
    ]);
    return { rows, total };
  }
}
