'use client';

import { customerIdSchema } from '@safeadventures/shared';
import { ChevronLeft } from 'lucide-react';
import { useStaff } from '@/components/admin/shell/staff-context';
import { SampleDataBanner } from '@/components/admin/ui/sample-data-banner';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { Link } from '@/i18n/routing';
import { isMockDataEnabled, moduleSource } from '@/lib/admin-api/registry';
import { CustomerProfile } from './customer-profile';
import { customersClient } from './customers-client';
import { customerStrings as words } from './strings';

function Loaded({ customerId }: { customerId: string }) {
  const { state, reload } = useClientQuery(customerId, async () =>
    (await customersClient()).get(customerId),
  );
  if (state.status === 'ready') return <CustomerProfile person={state.data} />;
  if (state.status === 'loading' || state.error === 'signedOut') {
    return <StatePanel kind="loading" />;
  }
  if (state.error === 'forbidden') return <StatePanel kind="noPermission" />;
  if (state.error === 'notFound') {
    return <StatePanel kind="empty" title={words.notFoundTitle} body={words.notFoundBody} />;
  }
  return <StatePanel kind="error" onRetry={reload} />;
}

/** `/admin/customers/:id`. */
export function CustomerScreen({ customerId }: { customerId: string }) {
  const { permissions } = useStaff();
  const source = moduleSource('customers');
  if (source !== 'mock' && source !== 'live') return <StatePanel kind="unavailable" />;
  const content = () => {
    if (!permissions.includes('bookings.read')) return <StatePanel kind="noPermission" />;
    if (!customerIdSchema.safeParse(customerId).success) {
      return <StatePanel kind="empty" title={words.notFoundTitle} body={words.notFoundBody} />;
    }
    return <Loaded customerId={customerId} />;
  };
  return (
    <div className="space-y-6">
      {isMockDataEnabled ? <SampleDataBanner /> : null}
      <Link
        href="/admin/customers"
        className="inline-flex min-h-11 items-center gap-1 text-sm font-bold"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden />
        {words.back}
      </Link>
      {content()}
    </div>
  );
}
