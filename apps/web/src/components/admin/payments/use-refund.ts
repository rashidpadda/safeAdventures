'use client';

import type { PaymentRow } from '@safeadventures/shared';
import { useState } from 'react';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { money } from './money';
import { paymentsClient } from './payments-client';
import {
  keyFor,
  refundOf,
  reloadedOutcome,
  type RefundBoxes,
  type RefundErrors,
  type RefundKeys,
} from './refund-form';
import { paymentStrings as words } from './strings';

/**
 * Two steps: the boxes, then the question; a refund is sent from the second only. When no answer
 * comes, nothing more can be sent until the booking's payments have been read again.
 */
export function useRefund(start: PaymentRow, keys: RefundKeys, onDone: (amount: number) => void) {
  const [row, setRow] = useState(start);
  const [boxes, setBoxes] = useState<RefundBoxes>({ amount: '', reason: '' });
  const [errors, setErrors] = useState<RefundErrors>({});
  const [isAsking, setAsking] = useState(false);
  // What the screen says about the last try: a refusal, or what a fresh read found.
  const [note, setNote] = useState<string | null>(null);
  const { isBusy, error, run, reset } = useClientAction();
  const { refund, errors: found } = refundOf(boxes, row.refundableMinor);

  async function send() {
    if (!refund) return;
    const { refundableMinor } = row;
    const idempotencyKey = keyFor(keys, row.orderId, { ...refund, refundableMinor });
    setNote(null);
    const result = await run(async () =>
      (await paymentsClient()).refund(row.orderId, { ...refund, idempotencyKey }),
    );
    if (result?.ok) {
      keys.delete(row.orderId);
      onDone(refund.amountMinor);
    } else if (result?.error === 'refused' && result.reason) {
      setNote(words.refusals[result.reason]);
    }
  }

  const [isUnread, setUnread] = useState(false);
  // A refund is with the provider: nothing more is sent from this dialog.
  const [isAwaiting, setAwaiting] = useState(false);
  const [isReading, setReading] = useState(false);
  async function readAgain() {
    setReading(true);
    const client = await paymentsClient();
    const result = await client.list({ q: row.reference, pageSize: 100 });
    setReading(false);
    const fresh = result.ok ? result.data.items.find((entry) => entry.id === row.id) : undefined;
    setUnread(!fresh);
    if (!fresh) return;
    reset();
    const outcome = reloadedOutcome(row, fresh);
    if (outcome === 'none') return setNote(words.notRecorded);
    keys.delete(row.orderId);
    setRow(fresh);
    setBoxes((current) => ({ ...current, amount: '' }));
    setAsking(false);
    setAwaiting(outcome === 'pending');
    setNote(
      outcome === 'pending'
        ? words.pending(money(fresh.pendingRefundMinor))
        : words.recorded(money(fresh.refundableMinor)),
    );
  }

  return {
    row,
    boxes,
    errors,
    isAsking: isAsking && refund !== null,
    amountMinor: refund?.amountMinor ?? 0,
    note,
    error,
    /** No answer came: whether money moved is not known. */
    isUnknown: error === 'unknown',
    isUnread,
    isAwaiting,
    isBusy: isBusy || isReading,
    change(patch: Partial<RefundBoxes>) {
      setBoxes((current) => ({ ...current, ...patch }));
      setErrors({});
      setNote(null);
    },
    review() {
      setErrors(found);
      setNote(null);
      setAsking(refund !== null);
    },
    back: () => setAsking(false),
    send,
    readAgain,
  };
}

export type RefundState = ReturnType<typeof useRefund>;
