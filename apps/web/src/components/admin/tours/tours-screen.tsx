'use client';

import { useStaff } from '@/components/admin/shell/staff-context';
import { PageHeader } from '@/components/admin/ui/page-header';
import { SampleDataBanner } from '@/components/admin/ui/sample-data-banner';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { isMockDataEnabled } from '@/lib/admin-api/registry';
import { Catalogue } from './catalogue';
import { toursStrings as words } from './strings';
import { useTourPane } from './tour-pane';

/** Tours need `catalog.write` to be read at all, so nothing is asked for without it. */
export function ToursScreen() {
  const { permissions } = useStaff();
  // Beside a list that is already there, this page has nothing of its own to add.
  if (useTourPane()) return null;
  return (
    <div className="space-y-6">
      {isMockDataEnabled ? <SampleDataBanner /> : null}
      {permissions.includes('catalog.write') ? (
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
