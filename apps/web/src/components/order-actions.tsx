'use client';

import { CalendarPlus, Check, Download, Share2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { buildIcs } from '@/lib/ics';
import { listText, text } from '@/lib/locale';
import type { OrderData } from './order-view';
import { Button } from './ui/button';

/** Download voucher (PDF from the API), Add to calendar (.ics built here) and Share. */
export function OrderActions({ order, email }: { order: OrderData; email: string }) {
  const t = useTranslations('order');
  const locale = useLocale();
  const [note, setNote] = useState('');

  const titleOf = (index: number) => text(order.items[index]?.title, locale);
  const guests = (index: number) => {
    const pax = order.items[index]?.pax;
    if (!pax) return '';
    return listText(
      [
        pax.adult ? t('adults', { count: pax.adult }) : '',
        pax.child ? t('children', { count: pax.child }) : '',
        pax.infant ? t('infants', { count: pax.infant }) : '',
      ].filter(Boolean),
      locale,
    );
  };

  function addToCalendar() {
    const ics = buildIcs({
      reference: order.reference,
      trips: order.items.map((item, index) => ({
        id: item.id,
        title: titleOf(index),
        date: item.date,
        time: item.slot,
        description: guests(index),
        location: order.pickup || undefined,
      })),
    });
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${order.reference}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  // The link would carry the email address, so only the booking summary is shared.
  async function share() {
    const summary = [
      t('shareText', { reference: order.reference }),
      ...order.items.map((item, index) => `${titleOf(index)} · ${item.date} ${item.slot}`),
    ].join('\n');
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: t('shareTitle'), text: summary });
        return;
      }
      await navigator.clipboard.writeText(summary);
      setNote(t('copied'));
      window.setTimeout(() => setNote(''), 3000);
    } catch {
      /* the visitor closed the share sheet */
    }
  }

  const query = `email=${encodeURIComponent(email)}&reference=${encodeURIComponent(order.reference)}`;
  const many = order.vouchers.length > 1;
  const grey = 'h-12 w-full justify-center sm:w-auto';
  return (
    <div>
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
        {order.vouchers.map((voucher, index) => (
          <Button key={voucher.code} asChild variant="primary" className="h-12 w-full sm:w-auto">
            <a href={`/v1/vouchers/${voucher.code}/pdf?${query}`}>
              <Download className="h-[18px] w-[18px]" aria-hidden />
              {many ? t('voucherN', { number: index + 1 }) : t('voucher')}
            </a>
          </Button>
        ))}
        <Button type="button" variant="soft" className={grey} onClick={addToCalendar}>
          <CalendarPlus className="h-[18px] w-[18px]" aria-hidden />
          {t('calendar')}
        </Button>
        <Button type="button" variant="soft" className={grey} onClick={() => void share()}>
          <Share2 className="h-[18px] w-[18px]" aria-hidden />
          {t('share')}
        </Button>
      </div>
      <p role="status" className="mt-2 min-h-5 text-sm font-medium text-success">
        {note ? (
          <span className="inline-flex items-center gap-1.5">
            <Check className="h-4 w-4" aria-hidden />
            {note}
          </span>
        ) : null}
      </p>
    </div>
  );
}
