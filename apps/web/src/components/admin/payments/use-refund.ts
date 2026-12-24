'use client';

import type { PaymentRow } from '@safeadventures/shared';
import { useState } from 'react';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { paymentsClient } from './payments-client';
import {
  keyFor,
  refundOf,
  type RefundBoxes,
  type RefundErrors,
  type RefundKeys,
} from './refund-form';
import { paymentStrings as words } from './strings';

/** Two steps: the boxes, then the question. The refund is sent from the second only. */
export function useRefund(row: PaymentRow, keys: RefundKeys, onDone: (amount: number) => void) {
  const [boxes, setBoxes] = useState<RefundBoxes>({ amount: '', reason: '' });
  const [errors, setErrors] = useState<RefundErrors>({});
  const [isAsking, setAsking] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const { isBusy, error, run } = useClientAction();
  const { refund, errors: found } = refundOf(boxes, row.refundableMinor);

  async function send() {
    if (!refund) return;
    const idempotencyKey = keyFor(keys, row.orderId, refund);
    setRefusal(null);
    const result = await run(async () =>
      (await paymentsClient()).refund(row.orderId, { ...refund, idempotencyKey }),
    );
    if (result?.ok) {
      keys.delete(row.orderId);
      onDone(refund.amountMinor);
    } else if (result?.error === 'refused' && result.reason) {
      setRefusal(words.refusals[result.reason]);
    }
  }

  return {
    boxes,
    errors,
    isAsking: isAsking && refund !== null,
    amountMinor: refund?.amountMinor ?? 0,
    refusal,
    error,
    /** No answer came: whether money moved is not known, so it is not sent again from here. */
    isUnknown: error === 'unknown',
    isBusy,
    change(patch: Partial<RefundBoxes>) {
      setBoxes((current) => ({ ...current, ...patch }));
      setErrors({});
      setRefusal(null);
    },
    review() {
      setErrors(found);
      setAsking(refund !== null);
    },
    back: () => setAsking(false),
    send,
  };
}

export type RefundState = ReturnType<typeof useRefund>;
