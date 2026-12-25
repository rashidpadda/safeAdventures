'use client';

import type { PaymentRow } from '@safeadventures/shared';
import { useEffect, type FormEvent } from 'react';
import { ActionError } from '@/components/admin/ui/action-error';
import { Dialog } from '@/components/admin/ui/dialog';
import { useRefusedFocus } from '@/components/admin/ui/use-refused-focus';
import { money } from './money';
import { RefundButtons } from './refund-buttons';
import { RefundFields } from './refund-fields';
import type { RefundKeys } from './refund-form';
import { paymentStrings as words } from './strings';
import { useRefund } from './use-refund';

export function RefundDialog({
  row,
  keys,
  onClose,
  onDone,
}: {
  row: PaymentRow;
  keys: RefundKeys;
  onClose: () => void;
  onDone: (amountMinor: number) => void;
}) {
  const state = useRefund(row, keys, onDone);
  const { container, refuse } = useRefusedFocus<HTMLFormElement>();
  const isWrong = Object.keys(state.errors).length > 0;
  useEffect(() => {
    if (isWrong) refuse();
  }, [isWrong, refuse]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (state.isBusy) return;
    if (state.isAsking) void state.send();
    else state.review();
  }

  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={words.refundOf(row.reference)}
      description={words.body}
      isLocked={state.isBusy}
      footer={<RefundButtons state={state} onClose={onClose} />}
    >
      <form ref={container} id="refund" noValidate onSubmit={submit}>
        {state.isAsking ? (
          <p className="font-bold [overflow-wrap:anywhere]">
            {words.question(money(state.amountMinor), state.row.guestName, state.row.reference)}
          </p>
        ) : (
          <RefundFields row={state.row} state={state} />
        )}
      </form>
      {state.note && !state.error ? (
        <p role="status" className="text-sm font-semibold">
          {state.note}
        </p>
      ) : null}
      {state.error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {state.isUnknown ? (
            state.isUnread ? (
              words.unread
            ) : (
              words.unknown
            )
          ) : (
            <ActionError error={state.error} message={state.note ?? undefined} />
          )}
        </p>
      ) : null}
    </Dialog>
  );
}
