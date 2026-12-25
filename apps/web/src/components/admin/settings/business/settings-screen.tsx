'use client';

import type { SiteDocument } from '@safeadventures/shared';
import { useEffect, useRef } from 'react';
import { useStaff } from '@/components/admin/shell/staff-context';
import { PageHeader } from '@/components/admin/ui/page-header';
import { SampleDataBanner } from '@/components/admin/ui/sample-data-banner';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { useLeaveWarning } from '@/components/admin/ui/use-leave-warning';
import { Link } from '@/i18n/routing';
import { isMockDataEnabled } from '@/lib/admin-api/registry';
import { HistoryCard } from './history-card';
import { SettingsBar } from './settings-bar';
import { SettingsCards } from './settings-cards';
import { settingsClient } from './settings-client';
import { settingsStrings as words } from './strings';
import { useSettingsDraft } from './use-settings-draft';

const NEEDED = ['legalName', 'licenceNo', 'dtcmNo', 'taxRegistrationNo', 'addressEn'] as const;

/** Moves to the first wrong box once a refused save is over and the boxes work again. */
function useFocusOnRefusal(refusals: number, isBusy: boolean) {
  const boxes = useRef<HTMLDivElement>(null);
  const handled = useRef(0);
  useEffect(() => {
    if (isBusy || refusals === handled.current) return;
    handled.current = refusals;
    boxes.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [refusals, isBusy]);
  return boxes;
}

function Editor({ site }: { site: SiteDocument }) {
  const history = useClientQuery('settings-history', async () =>
    (await settingsClient()).history(),
  );
  const draft = useSettingsDraft(site, history.refresh);
  useLeaveWarning(draft.changed.length > 0);
  const boxes = useFocusOnRefusal(draft.refusals, draft.isBusy);
  const missing = NEEDED.filter((field) => !draft.saved[field]);
  return (
    <>
      {missing.length > 0 ? (
        <p
          role="status"
          className="rounded-xl bg-status-warning-bg px-4 py-3 text-sm font-semibold text-status-warning-text"
        >
          {words.missing(missing.map((field) => words.labels[field]))}
        </p>
      ) : null}
      {/* The board keeps the changes in a column of their own beside the form. */}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div ref={boxes} className="min-w-0">
          <SettingsCards draft={draft} />
        </div>
        {history.state.status === 'ready' ? <HistoryCard changes={history.state.data} /> : null}
      </div>
      <SettingsBar draft={draft} />
    </>
  );
}

function Loaded() {
  const { state, reload } = useClientQuery('settings', async () => (await settingsClient()).get());
  if (state.status === 'ready') return <Editor site={state.data} />;
  if (state.status === 'loading' || state.error === 'signedOut') {
    return <StatePanel kind="loading" />;
  }
  if (state.error === 'forbidden') return <StatePanel kind="noPermission" />;
  return <StatePanel kind="error" onRetry={reload} />;
}

/** Only `settings.write` may read the settings, so nothing is asked for without it. */
export function SettingsScreen() {
  const { permissions } = useStaff();
  const mayEdit = permissions.includes('settings.write');
  return (
    <div className="space-y-6">
      {isMockDataEnabled ? <SampleDataBanner /> : null}
      <PageHeader eyebrow={words.eyebrow} title={words.title} description={words.description} />
      {mayEdit ? (
        <>
          {/* The other fields of the site still live in the earlier form. */}
          <Link
            href="/admin/settings/website"
            className="inline-flex min-h-11 items-center text-sm font-bold underline"
          >
            {words.other}
          </Link>
          <Loaded />
        </>
      ) : (
        <StatePanel kind="noPermission" />
      )}
    </div>
  );
}
