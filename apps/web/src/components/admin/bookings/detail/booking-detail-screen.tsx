'use client';

import type { OrderDetail } from '@safeadventures/shared';
import { SampleDataBanner } from '@/components/admin/ui/sample-data-banner';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { isMockDataEnabled } from '@/lib/admin-api/registry';
import { bookingsClient } from '../bookings-client';
import { ActivityCard } from './activity-card';
import { BookingHeader } from './booking-header';
import { CancellationCard } from './cancellation-card';
import { GuestCard } from './guest-card';
import { GuestsCard } from './guests-card';
import { PaymentCard } from './payment-card';
import { detailStrings as words } from './strings';
import { TripsCard } from './trips-card';

/** Two columns from the `xl` width; one column, in this order, below it. */
function Booking({ order }: { order: OrderDetail }) {
  return (
    <>
      <BookingHeader order={order} />
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
        <div className="min-w-0 flex-1 space-y-4">
          <TripsCard order={order} />
          <GuestsCard order={order} />
          <ActivityCard order={order} />
        </div>
        <div className="space-y-4 xl:w-[340px] xl:shrink-0">
          <GuestCard order={order} />
          <PaymentCard order={order} />
          <CancellationCard order={order} />
        </div>
      </div>
    </>
  );
}

export function BookingDetailScreen({ orderId }: { orderId: string }) {
  const { state, reload } = useClientQuery(orderId, async () =>
    (await bookingsClient()).get(orderId),
  );

  function content() {
    if (state.status === 'ready') return <Booking order={state.data} />;
    if (state.status === 'loading' || state.error === 'signedOut') {
      return <StatePanel kind="loading" />;
    }
    if (state.error === 'forbidden') return <StatePanel kind="noPermission" />;
    if (state.error === 'notFound') {
      return <StatePanel kind="empty" title={words.notFoundTitle} body={words.notFoundBody} />;
    }
    return <StatePanel kind="error" onRetry={reload} />;
  }

  return (
    <div className="space-y-6">
      {isMockDataEnabled ? <SampleDataBanner /> : null}
      {content()}
    </div>
  );
}
