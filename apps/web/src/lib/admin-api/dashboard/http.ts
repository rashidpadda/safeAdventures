/** The dashboard client over the API. The API leaves money out for those who may not see it. */
import { dashboardSchema, tourReportSchema } from '@safeadventures/shared';
import { httpRequest } from '../http-request.ts';
import type { DashboardClient } from './client.ts';

export function createHttpDashboardClient(): DashboardClient {
  return {
    dashboard: ({ date }) =>
      httpRequest(`/v1/admin/dashboard?${new URLSearchParams({ date })}`, dashboardSchema),
    tourReport: ({ from, to }) =>
      httpRequest(`/v1/admin/reports/tours?${new URLSearchParams({ from, to })}`, tourReportSchema),
  };
}
