'use client';

import { formatMoney, type Localized } from '@safeadventures/shared';
import { Backpack, Mail, MessageCircle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState, type ReactNode } from 'react';
import { ORDER_EMAIL_SENT } from '@/content/desert';
import { Link } from '@/i18n/routing';
import { cancelUntil } from '@/lib/cancel-until';
import { text } from '@/lib/locale';
import { isPaidOnline, type OrderData } from './order-view';
import { WhatsAppLink } from './site-settings';
import { Button } from './ui/button';

function Card({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={className ?? 'rounded-3xl bg-surface p-5 shadow-card ring-1 ring-line sm:p-6'}
    >
      <h2 className="text-lg font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

/** What happens next: the voucher, and what to bring from the product when it lists items. */
export function NextStepsCard({ order, email }: { order: OrderData; email: string }) {
  const t = useTranslations('order');
  const locale = useLocale();
  const [bring, setBring] = useState('');
  const slug = order.items[0]?.productSlug;
  useEffect(() => {
    if (!slug) return;
    void fetch(`/v1/catalog/products/${slug}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((product: { whatToBring?: Localized[] } | null) => {
        const items = (product?.whatToBring ?? []).slice(0, 3).map((item) => text(item, locale));
        setBring(items.join(', '));
      })
      .catch(() => undefined);
  }, [slug, locale]);
  const row = 'flex gap-3.5';
  const icon = 'mt-0.5 h-5 w-5 shrink-0 text-teal';
  return (
    <Card title={t('nextTitle')}>
      <ul className="mt-4 grid gap-4">
        {ORDER_EMAIL_SENT || order.vouchers.length ? (
          <li className={row}>
            <Mail className={icon} aria-hidden />
            <span>
              <span className="block text-[15px] font-bold text-ink">
                {ORDER_EMAIL_SENT ? t('nextEmail') : t('nextVoucher')}
              </span>
              <span className="mt-0.5 block text-[13.5px] leading-snug text-ink-muted">
                {ORDER_EMAIL_SENT ? t('nextEmailText', { email }) : t('nextVoucherText')}
              </span>
            </span>
          </li>
        ) : null}
        {bring ? (
          <li className={row}>
            <Backpack className={icon} aria-hidden />
            <span>
              <span className="block text-[15px] font-bold text-ink">{t('nextBring')}</span>
              <span className="mt-0.5 block text-[13.5px] leading-snug text-ink-muted">
                {bring}
              </span>
            </span>
          </li>
        ) : null}
      </ul>
    </Card>
  );
}

/** Amounts of the order. "Paid" and the VAT line appear only when the order says so. */
export function PaymentCard({ order }: { order: OrderData }) {
  const t = useTranslations('order');
  const locale = useLocale();
  const money = (minor: number) => formatMoney(minor, 'AED', locale);
  const { subtotalMinor, discountMinor = 0, taxMinor, totalMinor } = order.totals;
  const totalLabel = isPaidOnline(order)
    ? t('paidLabel')
    : order.paymentMode === 'pay_on_arrival'
      ? t('payOnDayTotal')
      : t('totalDue');
  return (
    <Card title={t('paymentTitle')}>
      <dl className="mt-4 grid gap-2.5 text-[15px] text-ink">
        {subtotalMinor !== undefined ? (
          <div className="flex justify-between gap-3">
            <dt>{t('tripsAmount')}</dt>
            <dd className="font-bold">{money(subtotalMinor)}</dd>
          </div>
        ) : null}
        {discountMinor > 0 ? (
          <div className="flex justify-between gap-3">
            <dt>{t('discount')}</dt>
            <dd className="font-bold text-success" dir="ltr">
              − {money(discountMinor)}
            </dd>
          </div>
        ) : null}
      </dl>
      <div className="mt-4 flex items-end justify-between gap-3 border-t border-line pt-4">
        <p className="text-base font-bold text-ink">{totalLabel}</p>
        <p className="whitespace-nowrap text-[28px] font-extrabold leading-none tracking-[-0.02em] text-ink">
          {money(totalMinor)}
        </p>
      </div>
      {taxMinor !== undefined ? (
        <p className="mt-3 flex justify-between gap-3 text-[13.5px] text-ink-muted">
          <span>{t('vatIncluded')}</span>
          <span>{money(taxMinor)}</span>
        </p>
      ) : null}
    </Card>
  );
}

/** Dark card: the free-cancellation deadline from the product policy and a way to reach us. */
export function NeedChangeCard({ order }: { order: OrderData }) {
  const t = useTranslations('order');
  const locale = useLocale();
  const deadlines = order.items
    .map((item) => cancelUntil(item.cancellation, item.date, item.slot))
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const soonest = deadlines[0];
  const when = soonest
    ? {
        time: new Intl.DateTimeFormat(locale, {
          hour: 'numeric',
          minute: '2-digit',
          timeZone: 'UTC',
        }).format(new Date(`1970-01-01T${soonest.time}:00Z`)),
        date: new Intl.DateTimeFormat(locale, {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          timeZone: 'UTC',
        }).format(new Date(`${soonest.date}T00:00:00Z`)),
      }
    : null;
  return (
    <Card title={t('changeTitle')} className="rounded-3xl bg-ink p-5 text-white shadow-card sm:p-6">
      <p className="mt-2 text-[15px] leading-relaxed text-white/80">
        {when ? t('changeText', when) : t('changeTextNoDeadline')}
      </p>
      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row lg:flex-col xl:flex-row">
        <Button
          asChild
          variant="whatsapp"
          className="h-12 w-full sm:w-auto sm:flex-1 lg:w-full lg:flex-none xl:w-auto xl:flex-1"
        >
          <WhatsAppLink message={t('whatsappMessage', { reference: order.reference })}>
            <MessageCircle className="h-[18px] w-[18px]" aria-hidden />
            {t('whatsappUs')}
          </WhatsAppLink>
        </Button>
        <Button
          asChild
          variant="light"
          className="h-12 w-full sm:w-auto sm:flex-1 lg:w-full lg:flex-none xl:w-auto xl:flex-1"
        >
          <Link href="/find-booking">{t('manage')}</Link>
        </Button>
      </div>
    </Card>
  );
}
