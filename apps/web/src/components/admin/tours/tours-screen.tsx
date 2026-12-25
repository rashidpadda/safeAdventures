'use client';

import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useStaff } from '@/components/admin/shell/staff-context';
import { PageHeader } from '@/components/admin/ui/page-header';
import { SampleDataBanner } from '@/components/admin/ui/sample-data-banner';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { Tabs } from '@/components/admin/ui/tabs';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { Button } from '@/components/ui/button';
import { isMockDataEnabled } from '@/lib/admin-api/registry';
import { NewTourDialog } from './new/new-tour-dialog';
import { newTourStrings } from './new/strings';
import { ServiceFilter } from './service-filter';
import { toursStrings as words } from './strings';
import { liveSummaryOf, TOUR_GROUPS, toursIn, type TourGroup } from './summary';
import { TourList } from './tour-list';
import { toursClient } from './tours-client';

const PANEL_ID = 'tour-group';

/** Tours need `catalog.write` to be read at all, so nothing is asked for without it. */
export function ToursScreen() {
  const { permissions } = useStaff();
  const mayRead = permissions.includes('catalog.write');
  return (
    <div className="space-y-6">
      {isMockDataEnabled ? <SampleDataBanner /> : null}
      {mayRead ? (
        <Catalogue />
      ) : (
        <>
          <PageHeader eyebrow={words.eyebrow} title={words.title} />
          <StatePanel kind="noPermission" />
        </>
      )}
    </div>
  );
}

function Catalogue() {
  const [group, setGroup] = useState<TourGroup>('safaris');
  const [service, setService] = useState('');
  const [isAdding, setAdding] = useState(false);
  const { state, reload } = useClientQuery('tours', async () => (await toursClient()).list());

  function content() {
    if (state.status === 'loading') return <StatePanel kind="loading" />;
    if (state.status === 'error') {
      if (state.error === 'signedOut') return <StatePanel kind="loading" />;
      if (state.error === 'forbidden') return <StatePanel kind="noPermission" />;
      return <StatePanel kind="error" onRetry={reload} />;
    }
    if (state.data.length === 0) return <StatePanel kind="empty" title={words.noTours} />;
    const shown = service ? state.data.filter((tour) => tour.categorySlug === service) : state.data;
    return (
      <>
        <ServiceFilter value={service} onChange={setService} />
        <Tabs
          label={words.groupsLabel}
          value={group}
          onChange={setGroup}
          panelId={PANEL_ID}
          items={TOUR_GROUPS.map((id) => ({
            id,
            label: words.groups[id],
            count: toursIn(shown, id).length,
          }))}
        />
        <div id={PANEL_ID} role="tabpanel" aria-label={words.groups[group]}>
          <TourList tours={toursIn(shown, group)} />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow={words.eyebrow}
        title={words.title}
        description={state.status === 'ready' ? liveSummaryOf(state.data) : undefined}
        actions={
          state.status === 'ready' ? (
            <Button variant="dark" size="sm" onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" aria-hidden />
              {newTourStrings.open}
            </Button>
          ) : null
        }
      />
      {content()}
      {isAdding ? <NewTourDialog onClose={() => setAdding(false)} /> : null}
    </>
  );
}
