'use client';

import { StatePanel } from '@/components/admin/ui/state-panel';
import { moduleSource } from '@/lib/admin-api/registry';
import { CustomersScreen } from './customers-screen';

/** `/admin/customers`: there was no customer screen before Phase 2, so without data it says so. */
export function CustomersRoute() {
  const source = moduleSource('customers');
  return source === 'mock' || source === 'live' ? (
    <CustomersScreen />
  ) : (
    <StatePanel kind="unavailable" />
  );
}
