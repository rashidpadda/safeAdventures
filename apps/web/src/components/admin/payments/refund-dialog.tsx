'use client';

import type { PaymentRow } from '@safeadventures/shared';
import { useEffect, type FormEvent } from 'react';
import { ActionError } from '@/components/admin/ui/action-error';
import { Dialog } from '@/components/admin/ui/dialog';
import { useRefusedFocus } from '@/components/admin/ui/use-refused-focus';
import { Button } from '@/components/ui/button';
import { money } from './money';
import { RefundFields } from './refund-fields';
import type { RefundKeys } from './refund-form';
import { paymentStrings as words } from './strings';
import { useRefund, type RefundState } from './use-refund';

function Buttons({
  state,
  onClose,
  onReload,
}: {
  state: RefundState;
  onClose: () => void;
  onReload: () => void;
}) {
  if (state.isUnknown) {
    return (
      <Button variant="dark" onClick={onReload}>
        {words.reload}
      </Button>
    );
  }
  const { isAsking, isBusy } = state;
  return (
    <>
      <Button variant="outline" disabled={isBusy} onClick={isAsking ? state.back : onClose}>
        {isAsking ? words.back : words.cancel}
      </Button>
      <Button type="submit" form="refund" variant="dark" disabled={isBusy}>
        {isAsking ? words.confirm(money(state.amountMinor)) : words.review}
      </Button>
    </>
  );
}

export function RefundDialog({
  row,
  keys,
  onClose,
  onDone,
  onReload,
}: {
  row: PaymentRow;
  keys: RefundKeys;
  onClose: () => void;
  onDone: (amountMinor: number) => void;
  onReload: () => void;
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

  const leave = state.isUnknown ? onReload : onClose;
  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => !isOpen && leave()}
      title={words.refundOf(row.reference)}
      description={words.body}
      isLocked={state.isBusy}
      footer={<Buttons state={state} onClose={onClose} onReload={onReload} />}
    >
      <form ref={container} id="refund" noValidate onSubmit={submit}>
        {state.isAsking ? (
          <p className="font-bold [overflow-wrap:anywhere]">
            {words.question(money(state.amountMinor), row.guestName, row.reference)}
          </p>
        ) : (
          <RefundFields row={row} state={state} />
        )}
      </form>
      {state.error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {state.isUnknown ? (
            words.unknown
          ) : (
            <ActionError error={state.error} message={state.refusal ?? undefined} />
          )}
        </p>
      ) : null}
    </Dialog>
  );
}
