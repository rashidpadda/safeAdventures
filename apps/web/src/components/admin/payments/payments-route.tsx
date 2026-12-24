'use client';

import { StatePanel } from '@/components/admin/ui/state-panel';
import { moduleSource } from '@/lib/admin-api/registry';
import { PaymentsScreen } from './payments-screen';

/** `/admin/payments`: there was no payments screen before Phase 2, so without data it says so. */
export function PaymentsRoute() {
  const source = moduleSource('payments');
  return source === 'mock' || source === 'live' ? (
    <PaymentsScreen />
  ) : (
    <StatePanel kind="unavailable" />
  );
}
