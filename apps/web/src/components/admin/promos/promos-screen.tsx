'use client';

import { useStaff } from '@/components/admin/shell/staff-context';
import { PageHeader } from '@/components/admin/ui/page-header';
import { SampleDataBanner } from '@/components/admin/ui/sample-data-banner';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { isMockDataEnabled } from '@/lib/admin-api/registry';
import { PromosBoard } from './promos-board';
import { promoStrings as words } from './strings';

/** Discounts change prices, so the screen needs `pricing.write`. */
export function PromosScreen() {
  const { permissions } = useStaff();
  return (
    <div className="space-y-6">
      {isMockDataEnabled ? <SampleDataBanner /> : null}
      <PageHeader eyebrow={words.eyebrow} title={words.title} description={words.description} />
      {permissions.includes('pricing.write') ? <PromosBoard /> : <StatePanel kind="noPermission" />}
    </div>
  );
}
