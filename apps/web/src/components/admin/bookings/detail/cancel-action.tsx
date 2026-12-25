'use client';

import { formatMoney, type OrderDetail, type Permission } from '@safeadventures/shared';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { isMockDataEnabled } from '@/lib/admin-api/registry';
import { cancelOptionsFor } from './cancel-choices';
import { CancelDialog } from './cancel-dialog';
import { detailStrings as words } from './strings';

/** The cancel button, its dialog and, afterwards, what was recorded. */
export function CancelAction({
  order,
  permissions,
  onCancelled,
}: {
  order: OrderDetail;
  permissions: readonly Permission[];
  onCancelled: () => void;
}) {
  const [isOpen, setOpen] = useState(false);
  const [refunded, setRefunded] = useState<number | null>(null);
  const [isChanged, setChanged] = useState(false);
  const outcome = useRef<HTMLParagraphElement>(null);
  const options = cancelOptionsFor(order, permissions);
  // The dialog hands focus back to the button; the button leaves when the refreshed order
  // arrives, and only then does focus move to the outcome.
  const hasClosed = (refunded !== null || isChanged) && !options;
  useEffect(() => {
    if (hasClosed) outcome.current?.focus();
  }, [hasClosed]);

  return (
    <div className="mt-4 space-y-2">
      {refunded !== null || isChanged ? (
        <p ref={outcome} role="status" tabIndex={-1} className="text-sm font-bold">
          {refunded !== null
            ? words.cancelDone(formatMoney(refunded, 'AED', 'en'), isMockDataEnabled)
            : words.bookingChanged}
        </p>
      ) : null}
      {options ? (
        <Button
          variant="outline"
          size="sm"
          className="w-full text-danger"
          onClick={() => {
            setChanged(false);
            setOpen(true);
          }}
        >
          {words.cancel[options.action]}
        </Button>
      ) : null}
      {isOpen && options ? (
        <CancelDialog
          order={order}
          options={options}
          onClose={() => setOpen(false)}
          onCancelled={(refundMinor) => {
            setOpen(false);
            setRefunded(refundMinor);
            onCancelled();
          }}
          onBookingChanged={() => {
            setOpen(false);
            setChanged(true);
            onCancelled();
          }}
        />
      ) : null}
    </div>
  );
}
