'use client';

import { ExternalLink } from 'lucide-react';
import { useStaff } from '@/components/admin/shell/staff-context';
import { PageHeader } from '@/components/admin/ui/page-header';
import { SampleDataBanner } from '@/components/admin/ui/sample-data-banner';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { isMockDataEnabled } from '@/lib/admin-api/registry';
import { PaymentsBoard } from './payments-board';
import { paymentStrings as words } from './strings';

const STRIPE_DASHBOARD = 'https://dashboard.stripe.com/';

/** Reading money needs `reports.read`; refunding needs `refunds.issue` as well. */
export function PaymentsScreen() {
  const { permissions } = useStaff();
  return (
    <div className="space-y-6">
      {isMockDataEnabled ? <SampleDataBanner /> : null}
      <PageHeader eyebrow={words.eyebrow} title={words.title} description={words.description} />
      {permissions.includes('reports.read') ? (
        <>
          <a
            href={STRIPE_DASHBOARD}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-1 text-sm font-bold underline"
          >
            {words.openStripe}
            <ExternalLink className="h-4 w-4" aria-hidden />
          </a>
          <PaymentsBoard />
        </>
      ) : (
        <StatePanel kind="noPermission" />
      )}
    </div>
  );
}
