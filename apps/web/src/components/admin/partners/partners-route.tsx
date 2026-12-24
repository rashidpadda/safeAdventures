'use client';

import { StatePanel } from '@/components/admin/ui/state-panel';
import { moduleSource } from '@/lib/admin-api/registry';
import { PartnersScreen } from './partners-screen';

/** `/admin/partners`: there was no partners screen before Phase 2, so without data it says so. */
export function PartnersRoute() {
  const source = moduleSource('partners');
  return source === 'mock' || source === 'live' ? (
    <PartnersScreen />
  ) : (
    <StatePanel kind="unavailable" />
  );
}
