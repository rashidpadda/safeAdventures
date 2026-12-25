'use client';

import { StatePanel } from '@/components/admin/ui/state-panel';
import { moduleSource } from '@/lib/admin-api/registry';
import { TeamScreen } from './team-screen';

/** `/admin/team`: there was no team screen before Phase 2, so without data it says so. */
export function TeamRoute() {
  const source = moduleSource('team');
  return source === 'mock' || source === 'live' ? (
    <TeamScreen />
  ) : (
    <StatePanel kind="unavailable" />
  );
}
