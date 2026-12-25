import type { ToursClient } from '@/lib/admin-api/tours/client';
import { loadToursClient } from '@/lib/admin-api/tours/load-client';
import { moduleSource } from '@/lib/admin-api/registry';

/** The client behind the tour screens. They only render when the registry gives them one. */
export function toursClient(): Promise<ToursClient> {
  const client = loadToursClient(moduleSource('tours'));
  if (!client) throw new Error('The tours were opened without a data client.');
  return client;
}
