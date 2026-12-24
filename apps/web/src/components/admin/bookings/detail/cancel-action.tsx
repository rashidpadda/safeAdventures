'use client';

import { formatMoney, type OrderDetail, type Permission } from '@safeadventures/shared';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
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
  const outcome = useRef<HTMLParagraphElement>(null);
  // The button leaves with the cancellation, so focus moves to the outcome.
  useEffect(() => {
    if (refunded !== null) outcome.current?.focus();
  }, [refunded]);
  const options = cancelOptionsFor(order, permissions);

  return (
    <div className="mt-4 space-y-2">
      {refunded !== null ? (
        <p ref={outcome} role="status" tabIndex={-1} className="text-sm font-bold">
          {words.cancelDone(formatMoney(refunded, 'AED', 'en'))}
        </p>
      ) : null}
      {options ? (
        <Button
          variant="outline"
          size="sm"
          className="w-full text-danger"
          onClick={() => setOpen(true)}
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
        />
      ) : null}
    </div>
  );
}
