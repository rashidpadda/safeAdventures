'use client';

import { Check, Clock3, Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { ORDER_EMAIL_SENT } from '@/content/desert';
import { isPaidOnline, type OrderData } from './order-view';

/**
 * Ivory band under the stepper: green tick, "You are booked, {name}." and one sentence that only
 * claims what is true for this order: nothing to pay when a code covered it all, payment
 * received only for online orders that are paid,
 * the confirmed wording for pay on the day, and the voucher email only once delivery is confirmed
 * (ORDER_EMAIL_SENT). Other statuses keep their own plain messages.
 */
export function OrderHero({
  order,
  firstName,
  email,
}: {
  order: OrderData;
  firstName: string;
  email: string;
}) {
  const t = useTranslations('order');
  const booked = order.status === 'paid' || order.status === 'confirmed';
  const headline = booked
    ? firstName
      ? t('bookedName', { name: firstName })
      : t('booked')
    : order.status === 'pending_payment'
      ? t('pending')
      : order.status === 'cancelled'
        ? t('cancelled')
        : order.status === 'refunded'
          ? t('refunded')
          : t('failed');
  const email_ = (
    <b className="font-bold text-ink" dir="ltr">
      {email}
    </b>
  );
  let sentence: ReactNode = null;
  if (booked) {
    if (order.totals.totalMinor === 0) {
      sentence = t.rich('bookedFree', { email: () => email_ });
    } else if (isPaidOnline(order)) {
      sentence = ORDER_EMAIL_SENT
        ? t.rich('paidSent', { email: () => email_ })
        : order.vouchers.length
          ? t.rich('paidReady', { email: () => email_ })
          : t.rich('paidPlain', { email: () => email_ });
    } else {
      sentence = order.vouchers.length
        ? t.rich('confirmedPayLater', { email: () => email_ })
        : t.rich('confirmedPayLaterPlain', { email: () => email_ });
    }
  }
  return (
    <div className="border-b border-line bg-ivory">
      <div className="mx-auto flex max-w-[1320px] items-center gap-4 px-5 pb-8 pt-6 sm:gap-[22px] sm:px-10 lg:pb-10 lg:pt-7">
        <span
          aria-hidden
          className={`grid h-14 w-14 shrink-0 place-items-center rounded-full lg:h-[72px] lg:w-[72px] ${booked ? 'bg-success/15 text-success' : 'bg-stone text-ink-muted'}`}
        >
          {booked ? (
            <Check className="h-7 w-7 lg:h-9 lg:w-9" strokeWidth={2.5} />
          ) : (
            <Clock3 className="h-7 w-7 lg:h-9 lg:w-9" strokeWidth={2} />
          )}
        </span>
        <div className="min-w-0">
          <h1 className="text-[28px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink [text-wrap:balance] lg:text-[40px]">
            {headline}
          </h1>
          {sentence ? (
            <p className="mt-2 text-[15px] leading-relaxed text-ink-muted lg:text-[17px]">
              {sentence}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** QR on the start side, the reference in large type, the pickup hint and the action buttons. */
export function ReferenceCard({
  reference,
  qr,
  actions,
  showHint = true,
}: {
  reference: string;
  qr: ReactNode;
  actions: ReactNode;
  /** The pickup hint belongs to booked orders only. */
  showHint?: boolean;
}) {
  const t = useTranslations('order');
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(reference);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      /* clipboard not available: the reference is selectable text */
    }
  }
  return (
    <section
      aria-labelledby="order-ref-label"
      className="rounded-3xl bg-surface p-5 shadow-card ring-1 ring-line sm:p-7"
    >
      <div className="grid items-center gap-6 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-8">
        {qr ? (
          <div className="mx-auto rounded-[18px] bg-surface p-3.5 shadow-[0_0_0_1px_var(--line)] sm:mx-0">
            {qr}
          </div>
        ) : null}
        <div className="min-w-0 text-center sm:text-start">
          <p
            id="order-ref-label"
            className="text-xs font-bold uppercase tracking-[0.1em] text-ink-muted rtl:tracking-normal"
          >
            {t('referenceLabel')}
          </p>
          <p className="mt-2 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
            <span
              dir="ltr"
              className="text-[40px] font-extrabold leading-none tracking-[-0.02em] text-ink"
            >
              {reference}
            </span>
            <button
              type="button"
              onClick={() => void copy()}
              aria-label={t('copyReference')}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-stone px-3.5 text-sm font-bold text-ink"
            >
              {copied ? (
                <Check className="h-4 w-4 text-success" aria-hidden />
              ) : (
                <Copy className="h-4 w-4" aria-hidden />
              )}
              {copied ? t('copied') : t('copy')}
            </button>
          </p>
          {showHint ? (
            <p className="mt-3 text-[14.5px] leading-relaxed text-ink-muted">
              {/* Without a QR (no vouchers yet) there is nothing to download: say the reference instead. */}
              {qr ? (
                <>
                  <span className="sm:hidden">{t('showShort')}</span>
                  <span className="hidden sm:inline">{t('showLong')}</span>
                </>
              ) : (
                t('showReference')
              )}
            </p>
          ) : null}
        </div>
      </div>
      <div className="mt-6">{actions}</div>
    </section>
  );
}
