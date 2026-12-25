import { moduleSource } from '@/lib/admin-api/registry';
import type { PartnersClient } from '@/lib/admin-api/partners/client';
import { loadPartnersClient } from '@/lib/admin-api/partners/load-client';

/** The client behind the partners screen. It only renders when the registry gives it one. */
export function partnersClient(): Promise<PartnersClient> {
  const client = loadPartnersClient(moduleSource('partners'));
  if (!client) throw new Error('Partners were opened without a data client.');
  return client;
}
