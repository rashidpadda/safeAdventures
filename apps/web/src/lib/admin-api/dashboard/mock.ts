/** The dashboard client over the same invented orders the bookings mock starts from. */
import {
  dashboardQuerySchema,
  tourReportQuerySchema,
  type Permission,
} from '@safeadventures/shared';
import { failed, succeeded } from '../client-result.ts';
import { createMockServer, type MockOptions } from '../mock-server.ts';
import { createOrderFixtures } from '../orders/fixtures.ts';
import type { DashboardClient } from './client.ts';
import { sampleDashboard, sampleTourReport } from './sample-figures.ts';

export function createMockDashboardClient({
  permissions,
  ...options
}: MockOptions & { permissions: readonly Permission[] }): DashboardClient {
  const now = options.now ?? (() => new Date());
  const orders = createOrderFixtures(now());
  const server = createMockServer(orders, options);
  return {
    dashboard: (input) =>
      server.answer(() => {
        const query = dashboardQuerySchema.safeParse(input);
        if (!query.success) return failed('refused');
        const rows = server.visible();
        return succeeded(sampleDashboard(rows, query.data.date, permissions, now()));
      }),
    tourReport: (input) =>
      server.answer(() => {
        // What the API will enforce: the report is money and needs the permission.
        if (!permissions.includes('reports.read')) return failed('forbidden');
        const query = tourReportQuerySchema.safeParse(input);
        if (!query.success) return failed('refused');
        return succeeded(sampleTourReport(server.visible(), query.data));
      }),
  };
}
