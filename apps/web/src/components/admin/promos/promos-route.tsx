'use client';

import { StatePanel } from '@/components/admin/ui/state-panel';
import { moduleSource } from '@/lib/admin-api/registry';
import { PromosScreen } from './promos-screen';

/** `/admin/promos`: there was no promo screen before Phase 2, so without data it says so. */
export function PromosRoute() {
  const source = moduleSource('promos');
  return source === 'mock' || source === 'live' ? (
    <PromosScreen />
  ) : (
    <StatePanel kind="unavailable" />
  );
}
