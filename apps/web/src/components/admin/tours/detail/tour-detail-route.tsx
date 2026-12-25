'use client';

import { StatePanel } from '@/components/admin/ui/state-panel';
import { moduleSource } from '@/lib/admin-api/registry';
import { TourDetailScreen } from './tour-detail-screen';

/** The old screen edits in place, so without data there is nothing at a tour's own address. */
export function TourDetailRoute({ productId }: { productId: string }) {
  const source = moduleSource('tours');
  if (source === 'mock' || source === 'live') return <TourDetailScreen productId={productId} />;
  return <StatePanel kind="unavailable" />;
}
