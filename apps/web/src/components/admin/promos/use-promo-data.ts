'use client';

import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { toursClient } from '../tours/tours-client';
import { promosClient } from './promos-client';

/** The three reads of the screen; each can fail on its own and is retried on its own. */
export function usePromoData() {
  const list = useClientQuery('promos', async () => (await promosClient()).list());
  const stats = useClientQuery('promo-stats', async () => (await promosClient()).stats(30));
  const tours = useClientQuery('promo-tours', async () => (await toursClient()).list());
  return { list, stats, tours };
}
