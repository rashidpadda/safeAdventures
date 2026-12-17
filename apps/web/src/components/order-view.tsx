'use client';

import type { CancellationPolicy, Localized } from '@safeadventures/shared';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { CheckoutSteps } from './checkout-steps';
import { FindBookingForm } from './account-panels';
import { OrderCrossSell } from './order-cross-sell';
import { OrderHero, ReferenceCard } from './order-confirmation-hero';
import { OrderActions } from './order-actions';
import { NeedChangeCard, NextStepsCard, PaymentCard } from './order-side-cards';
import { OrderTrips } from './order-trips';
import { OrderQr } from './order-qr';

/** One trip of a booking, as the order lookup returns it. */
export interface OrderItem {
  id: string;
  title: Localized;
  variantName?: Localized | null;
  date: string;
  slot: string;
  pax: { adult: number; child: number; infant: number };
  imageKey?: string | null;
  productSlug?: string | null;
  categorySlug?: string | null;
  lineTotalMinor?: number;
  cancellation?: CancellationPolicy;
}

/** The order lookup payload (`GET /v1/orders/lookup`). There is no card brand or payment status. */
export interface OrderData {
  status: string;
  reference: string;
  email?: string;
  paymentMode?: string;
  items: OrderItem[];
  totals: { subtotalMinor?: number; discountMinor?: number; taxMinor?: number; totalMinor: number };
  contact?: { name?: string; email?: string; phone?: string };
  pickup?: string;
  vouchers: { code: string; qrData?: string }[];
}

/** Booked and paid online, so "Payment received" and "Paid" are true. */
export function isPaidOnline(order: OrderData): boolean {
  return (
    (order.paymentMode ?? 'online') === 'online' &&
    (order.status === 'paid' || order.status === 'confirmed')
  );
}

export function OrderView({ reference, email }: { reference: string; email: string }) {
  const t = useTranslations('order');
  const [order, setOrder] = useState<OrderData | null>(null);
  // `loading` until the lookup answers; a refused lookup (wrong email) is a friendly message.
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');

  useEffect(() => {
    if (!email) return;
    void fetch(
      `/v1/orders/lookup?email=${encodeURIComponent(email)}&reference=${encodeURIComponent(reference)}`,
    )
      .then((response) => (response.ok ? response.json() : null))
      .then((data: OrderData | null) => {
        setOrder(data);
        setState(data ? 'ready' : 'missing');
      })
      .catch(() => setState('missing'));
  }, [email, reference]);

  if (!email) return <FindBookingForm />;
  if (state === 'loading')
    return (
      <p role="status" className="px-5 py-16 text-ink-muted">
        {t('loading')}
      </p>
    );
  if (!order)
    return (
      <div className="mx-auto max-w-[560px] px-5 py-16 text-center">
        <p role="alert" className="text-lg font-bold text-ink">
          {t('missing')}
        </p>
        <p className="mt-2 text-[15px] text-ink-muted">{t('missingHint')}</p>
      </div>
    );

  const first = order.items[0];
  const firstName = (order.contact?.name ?? '').trim().split(/\s+/)[0] ?? '';
  const voucher = order.vouchers[0];
  return (
    <>
      <CheckoutSteps current={4} />
      <OrderHero order={order} firstName={firstName} email={order.email ?? email} />
      <div className="mx-auto max-w-[1320px] px-5 pb-16 pt-8 sm:px-10 lg:pt-10">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
          <div className="grid min-w-0 gap-5">
            <ReferenceCard
              reference={order.reference}
              qr={
                voucher?.qrData ? (
                  <OrderQr data={voucher.qrData} reference={order.reference} />
                ) : null
              }
              actions={<OrderActions order={order} email={email} />}
            />
            <OrderTrips order={order} />
          </div>
          <div className="grid min-w-0 gap-5">
            <NextStepsCard order={order} email={order.email ?? email} />
            <PaymentCard order={order} />
            <NeedChangeCard order={order} />
          </div>
        </div>
        {first ? <OrderCrossSell order={order} /> : null}
      </div>
    </>
  );
}
