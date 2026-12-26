'use client';

import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { money } from './money';
import { paymentStrings as words } from './strings';
import type { RefundState } from './use-refund';

export function RefundButtons({ state, onClose }: { state: RefundState; onClose: () => void }) {
  const { isAsking, isUnknown, isBusy, row } = state;
  const back = useRef<HTMLSpanElement>(null);
  // The question takes the keyboard to "Back", so a second Enter cannot send the refund.
  useEffect(() => {
    if (isAsking && !isUnknown) back.current?.querySelector('button')?.focus();
  }, [isAsking, isUnknown]);

  if (isUnknown) {
    return (
      <Button key="reload" variant="dark" disabled={isBusy} onClick={() => void state.readAgain()}>
        {words.reload}
      </Button>
    );
  }
  if (row.refundableMinor === 0 || state.isAwaiting) {
    return (
      <Button key="close" variant="dark" onClick={onClose}>
        {words.close}
      </Button>
    );
  }
  return (
    <>
      <span ref={back}>
        <Button variant="outline" disabled={isBusy} onClick={isAsking ? state.back : onClose}>
          {isAsking ? words.back : words.cancel}
        </Button>
      </span>
      {/* Keyed apart: the button that sends is never the one that was just pressed. */}
      <Button
        key={isAsking ? 'send' : 'review'}
        type="submit"
        form="refund"
        variant="dark"
        disabled={isBusy}
      >
        {isAsking ? words.confirm(money(state.amountMinor)) : words.review}
      </Button>
    </>
  );
}
