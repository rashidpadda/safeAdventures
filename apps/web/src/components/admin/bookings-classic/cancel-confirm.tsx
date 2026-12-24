'use client';

import { formatMoney, type CancelAction } from '@safeadventures/shared';
import { useLocale } from 'next-intl';
import { Dialog } from '@/components/admin/ui/dialog';
import { Button } from '@/components/ui/button';
import { bookingsClassicStrings as words } from './strings';

/** "Are you sure?" before money moves: names the booking and what will be refunded. */
export function CancelConfirm({
  isOpen,
  onOpenChange,
  onConfirm,
  action,
  reference,
  totalMinor,
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onConfirm: () => void;
  action: CancelAction;
  reference: string;
  totalMinor: number;
}) {
  const locale = useLocale();
  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={words.confirmTitle(reference)}
      description={
        action === 'cancel'
          ? words.confirmBodyUnpaid
          : words.confirmBody(formatMoney(totalMinor, 'AED', locale))
      }
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {words.keep}
          </Button>
          <Button variant="dark" onClick={onConfirm}>
            {words.confirm}
          </Button>
        </>
      }
    />
  );
}
