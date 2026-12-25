import { moduleSource } from '@/lib/admin-api/registry';
import type { SettingsClient } from '@/lib/admin-api/settings/client';
import { loadSettingsClient } from '@/lib/admin-api/settings/load-client';

/** The client behind the settings screen. It only renders when the registry gives it one. */
export function settingsClient(): Promise<SettingsClient> {
  const client = loadSettingsClient(moduleSource('settings'));
  if (!client) throw new Error('The settings were opened without a data client.');
  return client;
}
