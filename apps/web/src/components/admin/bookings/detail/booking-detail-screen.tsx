'use client';

import type { OrderDetail, Permission } from '@safeadventures/shared';
import { useState } from 'react';
import { useStaff } from '@/components/admin/shell/staff-context';
import { SampleDataBanner } from '@/components/admin/ui/sample-data-banner';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { Button } from '@/components/ui/button';
import { isMockDataEnabled } from '@/lib/admin-api/registry';
import { bookingsClient } from '../bookings-client';
import { ActivityCard } from './activity-card';
import { BookingHeader } from './booking-header';
import { CancelAction } from './cancel-action';
import { CancellationCard } from './cancellation-card';
import { GuestCard } from './guest-card';
import { GuestsCard } from './guests-card';
import { NoteForm } from './note-form';
import { PaymentCard } from './payment-card';
import { PickupDialog } from './pickup-dialog';
import { ResendVoucherButton } from './resend-voucher-button';
import { detailStrings as words } from './strings';
import { TripsCard } from './trips-card';

/** Buttons in the header: only what this person may do, and what this booking has. */
function HeaderActions({
  order,
  canWrite,
  onChanged,
}: {
  order: OrderDetail;
  canWrite: boolean;
  onChanged: () => void;
}) {
  const [isEditingPickup, setEditingPickup] = useState(false);
  if (!canWrite) return null;
  return (
    <>
      {order.vouchers.length > 0 ? <ResendVoucherButton orderId={order.id} /> : null}
      <Button variant="outline" size="sm" onClick={() => setEditingPickup(true)}>
        {words.editPickup}
      </Button>
      {isEditingPickup ? (
        <PickupDialog
          order={order}
          onClose={() => setEditingPickup(false)}
          onSaved={() => {
            setEditingPickup(false);
            onChanged();
          }}
        />
      ) : null}
    </>
  );
}

/** Two columns from the `xl` width; one column, in this order, below it. */
function Booking({
  order,
  permissions,
  onChanged,
}: {
  order: OrderDetail;
  permissions: readonly Permission[];
  onChanged: () => void;
}) {
  const canWrite = permissions.includes('bookings.write');
  return (
    <>
      <BookingHeader order={order}>
        <HeaderActions order={order} canWrite={canWrite} onChanged={onChanged} />
      </BookingHeader>
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
        <div className="min-w-0 flex-1 space-y-4">
          <TripsCard order={order} />
          <GuestsCard order={order} />
          <ActivityCard order={order}>
            {canWrite ? <NoteForm orderId={order.id} onAdded={onChanged} /> : null}
          </ActivityCard>
        </div>
        <div className="space-y-4 xl:w-[340px] xl:shrink-0">
          <GuestCard order={order} />
          <PaymentCard order={order} />
          <CancellationCard order={order}>
            <CancelAction order={order} permissions={permissions} onCancelled={onChanged} />
          </CancellationCard>
        </div>
      </div>
    </>
  );
}

export function BookingDetailScreen({ orderId }: { orderId: string }) {
  const { permissions } = useStaff();
  const { state, reload, refresh } = useClientQuery(orderId, async () =>
    (await bookingsClient()).get(orderId),
  );

  function content() {
    if (state.status === 'ready') {
      return <Booking order={state.data} permissions={permissions} onChanged={refresh} />;
    }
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
