'use client';

import { gulfDate, type Dashboard, type Permission } from '@safeadventures/shared';
import { useStaff } from '@/components/admin/shell/staff-context';
import { formatDay } from '@/components/admin/ui/format-date';
import { PageHeader } from '@/components/admin/ui/page-header';
import { SampleDataBanner } from '@/components/admin/ui/sample-data-banner';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { useMediaQuery } from '@/components/admin/ui/use-media-query';
import { isMockDataEnabled } from '@/lib/admin-api/registry';
import { AttentionCard } from './attention-card';
import { dashboardClient } from './dashboard-client';
import { DeparturesCard } from './departures-card';
import { KpiCards } from './kpi-cards';
import { SourcesCard } from './sources-card';
import { dashboardStrings as words } from './strings';
import { greetingOf } from './summary';
import { ToursCard } from './tours-card';

/**
 * Phones get the Today board: figures, departures, then what needs attention. Wider screens add the
 * tour report and the sources, in two columns from `xl`.
 */
function Overview({ data, permissions }: { data: Dashboard; permissions: readonly Permission[] }) {
  const isPhone = useMediaQuery('(max-width: 639px)');
  const departures = <DeparturesCard rows={data.departures} date={data.date} />;
  const attention = <AttentionCard entries={data.attention} />;
  if (isPhone) {
    return (
      <div className="space-y-4">
        <KpiCards data={data} />
        {departures}
        {attention}
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <KpiCards data={data} />
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
        <div className="min-w-0 flex-1 space-y-4">
          {departures}
          {permissions.includes('reports.read') ? (
            <ToursCard today={data.date} permissions={permissions} />
          ) : null}
        </div>
        <div className="space-y-4 xl:w-[340px] xl:shrink-0">
          {attention}
          <SourcesCard sources={data.bySource} />
        </div>
      </div>
    </div>
  );
}

export function DashboardScreen() {
  const { name, permissions } = useStaff();
  const today = gulfDate(new Date());
  const { state, reload } = useClientQuery(today, async () =>
    (await dashboardClient(permissions)).dashboard({ date: today }),
  );

  function content() {
    if (state.status === 'ready') {
      return <Overview data={state.data} permissions={permissions} />;
    }
    if (state.status === 'loading' || state.error === 'signedOut') {
      return <StatePanel kind="loading" />;
    }
    if (state.error === 'forbidden') return <StatePanel kind="noPermission" />;
    return <StatePanel kind="error" onRetry={reload} />;
  }

  return (
    <div className="space-y-6">
      {isMockDataEnabled ? <SampleDataBanner /> : null}
      <PageHeader
        eyebrow={formatDay(today)}
        title={greetingOf(new Date(), name)}
        description={
          state.status === 'ready'
            ? words.summary(state.data.guestsToday, state.data.departures.length)
            : undefined
        }
      />
      {content()}
    </div>
  );
}
