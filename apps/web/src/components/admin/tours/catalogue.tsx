'use client';

import { Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PageHeader } from '@/components/admin/ui/page-header';
import { confirmLeave } from '@/components/admin/ui/leave-guard';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { Tabs } from '@/components/admin/ui/tabs';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { Button } from '@/components/ui/button';
import { NewTourDialog } from './new/new-tour-dialog';
import { newTourStrings } from './new/strings';
import { ServiceFilter } from './service-filter';
import { toursStrings as words } from './strings';
import { groupOf, liveSummaryOf, TOUR_GROUPS, toursIn, type TourGroup } from './summary';
import { TourList } from './tour-list';
import { toursClient } from './tours-client';

const PANEL_ID = 'tour-group';

/**
 * The tours with their filters. Beside an open tour (`isSplit`) it is the left column, under a
 * header that spans both.
 */
export function Catalogue({
  isSplit = false,
  selectedId,
  readKey = '',
  onRetry,
}: {
  isSplit?: boolean;
  selectedId?: string;
  /** Changes when the tours may have, so they are read again. */
  readKey?: string;
  /** The list is being read again after it failed. */
  onRetry?: () => void;
}) {
  const [picked, setGroup] = useState<TourGroup>();
  const [service, setService] = useState('');
  const [isAdding, setAdding] = useState(false);
  const { state, reload, refresh } = useClientQuery('tours', async () =>
    (await toursClient()).list(),
  );
  // Read again in place: a passing failure then keeps the list that is on screen.
  const readFor = useRef(readKey);
  useEffect(() => {
    if (readFor.current === readKey) return;
    readFor.current = readKey;
    refresh();
  }, [readKey, refresh]);
  const selected =
    state.status === 'ready' ? state.data.find((tour) => tour.id === selectedId) : undefined;
  // Follows the open tour until a group is picked by hand.
  const group = picked ?? (selected ? groupOf(selected) : 'safaris');

  function openNew() {
    // Creating a tour leaves the open one, and whatever is unsaved on it.
    if (confirmLeave()) setAdding(true);
  }

  function content() {
    if (state.status === 'loading') return <StatePanel kind="loading" />;
    if (state.status === 'error') {
      if (state.error === 'signedOut') return <StatePanel kind="loading" />;
      if (state.error === 'forbidden') return <StatePanel kind="noPermission" />;
      const retry = () => {
        reload();
        onRetry?.();
      };
      return <StatePanel kind="error" onRetry={retry} />;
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
          <TourList tours={toursIn(shown, group)} selectedId={selectedId} isNarrow={isSplit} />
        </div>
      </>
    );
  }

  return (
    <>
      <div className={isSplit ? 'col-span-2' : undefined}>
        <PageHeader
          eyebrow={words.eyebrow}
          title={words.title}
          description={state.status === 'ready' ? liveSummaryOf(state.data) : undefined}
          actions={
            state.status === 'ready' ? (
              <Button variant="dark" size="sm" onClick={openNew}>
                <Plus className="h-4 w-4" aria-hidden />
                {newTourStrings.open}
              </Button>
            ) : null
          }
        />
      </div>
      <div className="min-w-0 space-y-6">{content()}</div>
      {isAdding ? <NewTourDialog onClose={() => setAdding(false)} /> : null}
    </>
  );
}
