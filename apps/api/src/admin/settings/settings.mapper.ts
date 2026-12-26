import {
  defaultBusinessSettings,
  mergeSiteSettings,
  type SiteDocument,
} from '@safeadventures/shared';
import type { StoredSite } from './settings.repository';

/** The version of a document that was never saved, or was saved before versions. */
export const UNSAVED_VERSION = new Date(0);

export const versionOf = (stored: StoredSite | null) => stored?.updatedAt ?? UNSAVED_VERSION;

export function toSiteDocument(stored: StoredSite | null): SiteDocument {
  return {
    ...mergeSiteSettings(stored?.data),
    business: stored?.business ?? defaultBusinessSettings(),
    updatedAt: versionOf(stored).toISOString(),
  };
}
