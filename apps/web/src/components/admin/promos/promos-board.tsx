'use client';

import { gulfDate, type Promo } from '@safeadventures/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { ActionError } from '@/components/admin/ui/action-error';
import { StaleNotice } from '@/components/admin/ui/stale-notice';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { Tabs } from '@/components/admin/ui/tabs';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { Button } from '@/components/ui/button';
import { toursClient } from '../tours/tours-client';
import { PromoDialog } from './promo-dialog';
import { PromoFigures } from './promo-figures';
import { PromoList } from './promo-list';
import { statusOf } from './promo-view';
import { promosClient } from './promos-client';
import { promoStrings as words } from './strings';

const FILTERS = ['all', 'live'] as const;
const PANEL_ID = 'promo-codes';

/** `undefined` is closed; `null` a new code. */
type Editing = Promo | null | undefined;

export function PromosBoard() {
  const list = useClientQuery('promos', async () => (await promosClient()).list());
  const stats = useClientQuery('promo-stats', async () => (await promosClient()).stats(30));
  const tours = useClientQuery('promo-tours', async () => (await toursClient()).list());
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all');
  const [editing, setEditing] = useState<Editing>(undefined);
  const { isBusy, error, run } = useClientAction();
  const { state } = list;

  if (state.status !== 'ready') {
    if (state.status === 'loading' || state.error === 'signedOut') {
      return <StatePanel kind="loading" />;
    }
    if (state.error === 'forbidden') return <StatePanel kind="noPermission" />;
    return <StatePanel kind="error" onRetry={list.reload} />;
  }
  const today = gulfDate(new Date());
  const live = state.data.filter((promo) => statusOf(promo, today) === 'live');
  const shown = filter === 'live' ? live : state.data;
  const figures = stats.state.status === 'ready' ? stats.state.data : null;

  async function toggle(promo: Promo) {
    const result = await run(async () =>
      (await promosClient()).update(promo.id, { isActive: !promo.isActive }),
    );
    if (result?.ok) list.refresh();
  }

  return (
    <>
      {list.isStale ? <StaleNotice onRefresh={list.refresh} /> : null}
      <Button size="sm" onClick={() => setEditing(null)}>
        <Plus className="h-4 w-4" aria-hidden />
        {words.newCode}
      </Button>
      {figures ? <PromoFigures totals={figures.totals} /> : null}
      <Tabs
        label={words.filterLabel}
        value={filter}
        onChange={setFilter}
        panelId={PANEL_ID}
        items={FILTERS.map((id) => ({
          id,
          label: words.filters[id],
          count: id === 'live' ? live.length : state.data.length,
        }))}
      />
      <div id={PANEL_ID} role="tabpanel" aria-label={words.filters[filter]} className="space-y-3">
        {shown.length === 0 ? (
          <StatePanel kind="empty" title={filter === 'live' ? words.noneLive : words.none} />
        ) : (
          <PromoList
            promos={shown}
            stats={figures}
            actions={{ isBusy, onEdit: setEditing, onToggle: (promo) => void toggle(promo) }}
          />
        )}
        {error ? (
          <p role="alert" className="text-sm font-medium text-danger">
            <ActionError error={error} />
          </p>
        ) : null}
      </div>
      {editing === undefined ? null : (
        <PromoDialog
          promo={editing ?? undefined}
          tours={tours.state.status === 'ready' ? tours.state.data : []}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            list.refresh();
          }}
        />
      )}
    </>
  );
}
