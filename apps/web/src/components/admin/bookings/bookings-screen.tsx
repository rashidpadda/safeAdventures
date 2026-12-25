'use client';

import { ORDER_TABS, type OrderList } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { PageHeader } from '@/components/admin/ui/page-header';
import { Pager } from '@/components/admin/ui/pager';
import { SampleDataBanner } from '@/components/admin/ui/sample-data-banner';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { Tabs } from '@/components/admin/ui/tabs';
import type { QueryState } from '@/components/admin/ui/use-client-query';
import { isMockDataEnabled } from '@/lib/admin-api/registry';
import { BookingsFilters } from './bookings-filters';
import { BookingsTable } from './bookings-table';
import { ExportButton } from './export-button';
import type { ListFilters } from './list-url';
import { bookingsStrings as words } from './strings';
import { useBookingsList } from './use-bookings-list';

const PANEL_ID = 'bookings-panel';

function Results({
  state,
  onRetry,
  onPageChange,
}: {
  state: QueryState<OrderList>;
  onRetry: () => void;
  onPageChange: (page: number) => void;
}) {
  if (state.status === 'error') {
    if (state.error === 'forbidden') return <StatePanel kind="noPermission" />;
    if (state.error === 'signedOut') return <StatePanel kind="loading" />;
    return <StatePanel kind="error" onRetry={onRetry} />;
  }
  if (state.status === 'loading') return <StatePanel kind="loading" />;
  const { data } = state;
  if (data.total === 0) {
    return <StatePanel kind="empty" title={words.emptyTitle} body={words.emptyBody} />;
  }
  return (
    <div className="space-y-4">
      <BookingsTable rows={data.items} />
      <Pager
        page={data.page}
        pageSize={data.pageSize}
        total={data.total}
        onPageChange={onPageChange}
      />
    </div>
  );
}

export function BookingsScreen() {
  const { filters, change, state, reload } = useBookingsList();
  const counts = state.status === 'ready' ? state.data.counts : undefined;
  const tabs = ORDER_TABS.map((id) => ({ id, label: words.tabs[id], count: counts?.[id] }));
  return (
    <div className="space-y-6">
      {isMockDataEnabled ? <SampleDataBanner /> : null}
      <PageHeader
        eyebrow={words.eyebrow}
        title={words.title}
        description={counts ? words.total(counts.all) : undefined}
        actions={<ExportButton filters={filters} />}
      />
      <Tabs
        label={words.tabsLabel}
        items={tabs}
        value={filters.tab}
        onChange={(tab: ListFilters['tab']) => change({ tab }, 'push')}
        panelId={PANEL_ID}
      />
      <Card className="space-y-4">
        <BookingsFilters filters={filters} onChange={change} />
        <div id={PANEL_ID} role="tabpanel" aria-label={words.panelLabel}>
          <Results
            state={state}
            onRetry={reload}
            onPageChange={(page) => change({ page }, 'push')}
          />
        </div>
      </Card>
    </div>
  );
}
