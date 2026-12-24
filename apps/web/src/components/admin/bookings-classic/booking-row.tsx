'use client';

import { cancelActionFor, formatMoney } from '@safeadventures/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { cancelOrder, type CancelResult } from '@/lib/admin-api/cancel-order';
import { CancelConfirm } from './cancel-confirm';
import { bookingsClassicStrings as words } from './strings';

export interface ClassicOrder {
  id: string;
  reference: string;
  email: string;
  status: string;
  totalMinor: number;
}

/** One booking of the old list. Its status changes only when the API confirms it. */
export function BookingRow({ order }: { order: ClassicOrder }) {
  const t = useTranslations('admin');
  const locale = useLocale();
  const [result, setResult] = useState<CancelResult | null>(null);
  const [isCancelling, setCancelling] = useState(false);

  const [isConfirming, setConfirming] = useState(false);

  async function handleCancel() {
    setConfirming(false);
    setCancelling(true);
    setResult(null);
    setResult(await cancelOrder(order.id));
    setCancelling(false);
  }

  const status = result?.ok ? result.status : order.status;
  const action = cancelActionFor(status);
  // The button leaves once the booking is closed, so focus moves to what happened.
  const outcome = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (result?.ok) outcome.current?.focus();
  }, [result]);

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
      <span>
        {order.reference} · {order.email} · {status}
      </span>
      {/* Order totals and charges are always in AED, whatever currency the customer viewed. */}
      {result?.ok ? (
        <span ref={outcome} role="status" tabIndex={-1} className="font-bold text-ink">
          {result.refundMinor === null
            ? words.noNewRefund
            : words.refund(formatMoney(result.refundMinor, 'AED', locale))}
        </span>
      ) : null}
      {action ? (
        <>
          <button
            type="button"
            className="min-h-11 text-gold aria-disabled:opacity-50"
            // Not `disabled`: the button must be able to take focus back from the confirm step.
            aria-disabled={isCancelling}
            onClick={() => setConfirming(!isCancelling)}
          >
            {action === 'cancel' ? words.cancelOnly : t('cancel')}
          </button>
          <CancelConfirm
            isOpen={isConfirming}
            onOpenChange={setConfirming}
            onConfirm={() => void handleCancel()}
            action={action}
            reference={order.reference}
            totalMinor={order.totalMinor}
          />
        </>
      ) : null}
      {result && !result.ok ? (
        <p role="alert" className="w-full font-medium text-danger">
          {words[result.reason]}
        </p>
      ) : null}
    </li>
  );
}
