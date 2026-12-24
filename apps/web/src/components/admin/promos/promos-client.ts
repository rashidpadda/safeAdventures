import { moduleSource } from '@/lib/admin-api/registry';
import type { PromosClient } from '@/lib/admin-api/promos/client';
import { loadPromosClient } from '@/lib/admin-api/promos/load-client';

/** The client behind the promo screens. It only renders when the registry gives it one. */
export function promosClient(): Promise<PromosClient> {
  const client = loadPromosClient(moduleSource('promos'));
  if (!client) throw new Error('Promo codes were opened without a data client.');
  return client;
}
