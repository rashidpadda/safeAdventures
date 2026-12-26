import { Injectable } from '@nestjs/common';
import type { SiteDocument, SiteSave } from '@safeadventures/shared';
import type { ClientSession } from 'mongoose';
import { isDuplicateKey } from '../platform/api-exception.filter';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import type { StaffMember } from '../platform/staff.guard';
import { TransactionRunner } from '../platform/transaction-runner';
import { toSiteDocument, versionOf } from './settings.mapper';
import { SettingsRepository } from './settings.repository';
import { siteSettingsFrom } from './site-input';

@Injectable()
export class SettingsService {
  constructor(
    private readonly repository: SettingsRepository,
    private readonly transactions: TransactionRunner,
    private readonly audit: AuditWriter,
  ) {}

  async get(): Promise<SiteDocument> {
    return toSiteDocument(await this.repository.find());
  }

  /**
   * The website settings are replaced by what is sent. The business settings change only when
   * sent, and then only on the version they were read at.
   */
  async save(request: SiteSave, staff: StaffMember): Promise<SiteDocument> {
    const data = siteSettingsFrom(request);
    try {
      await this.transactions.run((session) => this.apply(data, request, staff, session));
    } catch (error) {
      // Two first saves at once: the other one created the document.
      if (isDuplicateKey(error)) throw new DomainError(409, 'VERSION_CONFLICT');
      throw error;
    }
    return this.get();
  }

  private async apply(
    data: ReturnType<typeof siteSettingsFrom>,
    { business, updatedAt }: SiteSave,
    staff: StaffMember,
    session: ClientSession,
  ): Promise<void> {
    const stored = await this.repository.find(session);
    if (business && Date.parse(updatedAt!) !== versionOf(stored).getTime()) {
      throw new DomainError(409, 'VERSION_CONFLICT');
    }
    await this.repository.save({ data, ...(business && { business }) }, session);
    const before = toSiteDocument(stored).business;
    await this.audit.record(
      {
        actorId: staff.id,
        action: 'site.update',
        entity: 'site',
        entityId: 'site',
        ...(business && { details: { before, after: business } }),
      },
      session,
    );
  }
}
