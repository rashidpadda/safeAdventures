/** The settings screen talks to this and never knows whether the data is sample or real. */
import type { AuditEntry, SiteDocument, VersionRefusal } from '@safeadventures/shared';
import type { ClientResult } from '../client-result.ts';

export interface SettingsClient {
  get(): Promise<ClientResult<SiteDocument>>;
  /** Replaces the whole document, so it must be built on a fresh read. */
  save(document: SiteDocument): Promise<ClientResult<SiteDocument, VersionRefusal>>;
  /** The latest changes to these settings, newest first. */
  history(): Promise<ClientResult<AuditEntry[]>>;
}
