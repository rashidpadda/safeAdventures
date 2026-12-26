/** The settings screen's data client on a sample document. Nothing is sent anywhere. */
import { businessSettingsSchema, type AuditEntry } from '@safeadventures/shared';
import { failed, refused, succeeded } from '../client-result.ts';
import { createMockServer, type MockOptions } from '../mock-server.ts';
import type { SettingsClient } from './client.ts';
import { createSiteFixture } from './fixtures.ts';

export function createMockSettingsClient(options: MockOptions = {}): SettingsClient {
  let site = createSiteFixture();
  const changes: AuditEntry[] = [];
  const server = createMockServer<{ id: string }>([], options);
  const now = options.now ?? (() => new Date());
  let lastId = 95000;

  return {
    get: () => server.answer(() => succeeded(structuredClone(site))),
    save: (document) =>
      server.answer(() => {
        if (!businessSettingsSchema.safeParse(document.business).success) return failed('refused');
        if (document.updatedAt !== site.updatedAt) return refused('version_conflict');
        const updatedAt = new Date(Date.parse(site.updatedAt) + 1000).toISOString();
        site = { ...structuredClone(document), updatedAt };
        changes.unshift({
          id: (lastId += 1).toString(16).padStart(24, '0'),
          createdAt: now().toISOString(),
          actorId: '64b000000000000000000001',
          actorName: 'Test Staff 01',
          action: 'site.update',
          entityType: 'site',
          entityId: 'site',
        });
        return succeeded(structuredClone(site));
      }),
    history: () => server.answer(() => succeeded(structuredClone(changes))),
  };
}
