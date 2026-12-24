import type { Permission } from '@safeadventures/shared';
import type { DashboardClient } from '@/lib/admin-api/dashboard/client';
import { loadDashboardClient } from '@/lib/admin-api/dashboard/load-client';
import { moduleSource } from '@/lib/admin-api/registry';

/** The client behind the dashboard. It only renders when the registry gives it one. */
export function dashboardClient(permissions: readonly Permission[]): Promise<DashboardClient> {
  const client = loadDashboardClient(moduleSource('dashboard'), permissions);
  if (!client) throw new Error('The dashboard was opened without a data client.');
  return client;
}
