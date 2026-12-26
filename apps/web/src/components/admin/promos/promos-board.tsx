'use client';

import { gulfDate, type Product, type Promo } from '@safeadventures/shared';
import { useRef, useState } from 'react';
import { ActionError } from '@/components/admin/ui/action-error';
import { confirmLeave } from '@/components/admin/ui/leave-guard';
import { StaleNotice } from '@/components/admin/ui/stale-notice';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { kitStrings as kit } from '@/components/admin/ui/strings';
import { Tabs } from '@/components/admin/ui/tabs';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { useMediaQuery } from '@/components/admin/ui/use-media-query';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { DESKTOP } from './editor-frame';
import { NewCodeButton } from './new-code-button';
import { PromoEditor } from './promo-editor';
import { PromoFigures } from './promo-figures';
import { PromoList } from './promo-list';
import { hasEnded, inFilter, PROMO_FILTERS, type PromoFilter } from './promo-view';
import { promosClient } from './promos-client';
import { promoStrings as words } from './strings';
import { usePromoData } from './use-promo-data';

const PANEL_ID = 'promo-codes';
const EMPTY = { all: words.none, live: words.noneLive, ended: words.noneEnded };

/**
 * Focuses what opened the editor. The list may have changed layout meanwhile, so a row's button is
 * found again by its name, among those on screen.
 */
function focusAgain(opener: Element | null, list: HTMLElement | null) {
  if (!(opener instanceof HTMLElement)) return;
  const name = opener.getAttribute('aria-label');
  const again = name
    ? [...(list?.querySelectorAll<HTMLElement>('button') ?? [])].find(
        (button) => button.getAttribute('aria-label') === name && button.offsetParent !== null,
      )
    : undefined;
  (again ?? opener).focus();
}

/** `undefined` is closed; `null` a new code. */
type Editing = Promo | null | undefined;

export function PromosBoard() {
  const { list, stats, tours } = usePromoData();
  const isPhone = useMediaQuery('(max-width: 767px)');
  const isDesktop = useMediaQuery(DESKTOP);
  const [filter, setFilter] = useState<PromoFilter>('all');
  const [isShowingEnded, setShowingEnded] = useState(false);
  const [editing, setEditing] = useState<Editing>(undefined);
  const { isBusy, error, run } = useClientAction();
  const [isOutdated, setOutdated] = useState(false);
  const listArea = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  const { state } = list;

  if (state.status !== 'ready') {
    if (state.status === 'loading' || state.error === 'signedOut') {
      return <StatePanel kind="loading" />;
    }
    if (state.error === 'forbidden') return <StatePanel kind="noPermission" />;
    return <StatePanel kind="error" onRetry={list.reload} />;
  }
  const today = gulfDate(new Date());
  const inTab = state.data.filter((promo) => inFilter(promo, filter, today));
  const isHiding = isPhone && filter === 'all' && !isShowingEnded;
  const shown = isHiding ? inTab.filter((promo) => !hasEnded(promo, today)) : inTab;
  const figures = stats.state.status === 'ready' ? stats.state.data : null;
  // Opening another code would drop what is typed beside the list, so it asks first.
  function edit(next: Editing) {
    if (!confirmLeave()) return;
    opener.current = document.activeElement;
    setEditing(next);
  }
  function closeEditor() {
    setEditing(undefined);
    // After the panel is gone; the button may since have been drawn again.
    setTimeout(() => focusAgain(opener.current, listArea.current));
  }

  async function toggle(promo: Promo) {
    const change = { isActive: !promo.isActive, updatedAt: promo.updatedAt };
    const result = await run(async () => (await promosClient()).update(promo.id, change));
    const isStale = result?.ok === false && result.error === 'refused';
    setOutdated(isStale);
    if (isStale) list.refresh();
    if (!result?.ok) return;
    // In a filtered list the row may leave, and the keyboard would be left nowhere.
    if (filter === 'live') listArea.current?.focus();
    list.refresh();
  }

  const toursData: Product[] = tours.state.status === 'ready' ? tours.state.data : [];
  return (
    <>
      {list.isStale ? <StaleNotice onRefresh={list.refresh} /> : null}
      {isPhone ? null : <NewCodeButton onClick={() => edit(null)} />}
      {figures ? <PromoFigures totals={figures.totals} /> : null}
      {stats.state.status === 'error' ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {words.statsFailed}{' '}
          <button type="button" className="min-h-11 font-bold underline" onClick={stats.reload}>
            {words.retry}
          </button>
        </p>
      ) : null}
      <Tabs
        label={words.filterLabel}
        value={filter}
        onChange={setFilter}
        panelId={PANEL_ID}
        items={PROMO_FILTERS.map((id) => ({
          id,
          label: words.filters[id],
          count: state.data.filter((promo) => inFilter(promo, id, today)).length,
        }))}
      />
      <div
        className={cn(
          'grid gap-4',
          editing !== undefined && isDesktop && 'grid-cols-[minmax(0,1fr)_22rem]',
        )}
      >
        <div
          ref={listArea}
          id={PANEL_ID}
          role="tabpanel"
          tabIndex={-1}
          aria-label={words.filters[filter]}
          className="min-w-0 space-y-3"
        >
          {shown.length === 0 ? (
            <StatePanel kind="empty" title={EMPTY[filter]} />
          ) : (
            <PromoList
              promos={shown}
              isBesideEditor={editing !== undefined}
              stats={figures}
              actions={{ isBusy, onEdit: edit, onToggle: (promo) => void toggle(promo) }}
            />
          )}
          {isHiding && shown.length < inTab.length ? (
            <Button variant="outline" size="sm" onClick={() => setShowingEnded(true)}>
              {words.showEnded}
            </Button>
          ) : null}
          {error ? (
            <p role="alert" className="text-sm font-medium text-danger">
              <ActionError error={error} message={isOutdated ? kit.versionConflict : undefined} />
            </p>
          ) : null}
        </div>
        {editing === undefined ? null : (
          <PromoEditor
            key={editing?.id ?? 'new'}
            promo={editing ?? undefined}
            tours={toursData}
            onRetryTours={tours.state.status === 'error' ? tours.reload : undefined}
            onClose={closeEditor}
            onOutdated={list.refresh}
            onSaved={() => {
              closeEditor();
              list.refresh();
            }}
          />
        )}
      </div>
      {isPhone ? <NewCodeButton isFixed onClick={() => edit(null)} /> : null}
    </>
  );
}
