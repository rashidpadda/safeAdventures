import { Injectable } from '@nestjs/common';
import {
  IMAGE_UPLOAD_MAX_BYTES,
  type UploadRequest,
  type UploadResponse,
} from '@safeadventures/shared';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import type { StaffMember } from '../platform/staff.guard';
import { TransactionRunner } from '../platform/transaction-runner';
import { AssetRepository } from './asset.repository';
import { imageTypeOf } from './image-type';

const DATA_URL = /^data:([a-z]+\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/]+={0,2})$/;

const refuse = (message: string) =>
  new DomainError(400, 'VALIDATION_FAILED', [{ path: 'dataUrl', message }]);

function photoOf(dataUrl: string) {
  const [, declared, encoded] = DATA_URL.exec(dataUrl) ?? [];
  if (!encoded) throw refuse('Send the photo as a data URL');
  const data = Buffer.from(encoded, 'base64');
  if (data.length > IMAGE_UPLOAD_MAX_BYTES) throw refuse('The photo is larger than 3 MB');
  const contentType = imageTypeOf(data);
  if (!contentType || contentType !== declared) throw refuse('Upload a JPEG, PNG or WebP photo');
  return { contentType, data, size: data.length };
}

@Injectable()
export class AssetService {
  constructor(
    private readonly repository: AssetRepository,
    private readonly transactions: TransactionRunner,
    private readonly audit: AuditWriter,
  ) {}

  async upload({ name, dataUrl }: UploadRequest, staff: StaffMember): Promise<UploadResponse> {
    const photo = photoOf(dataUrl);
    const id = await this.transactions.run(async (session) => {
      const assetId = await this.repository.insert({ ...photo, name }, session);
      await this.audit.record(
        {
          actorId: staff.id,
          action: 'asset.upload',
          entity: 'asset',
          entityId: assetId,
          details: { size: photo.size },
        },
        session,
      );
      return assetId;
    });
    return { id, url: `/v1/assets/${id}` };
  }
}
