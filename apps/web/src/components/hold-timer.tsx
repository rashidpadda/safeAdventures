'use client';

import { Clock } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { holdRemaining } from '@/lib/hold-remaining';

/**
 * Peach banner above the cart lines. With an `expiresAt` (a checkout hold exists) it counts down
 * and states the end time; without one it shows reassurance copy and no deadline, because seats
 * are only held once checkout starts. `role="timer"` is not announced on every tick.
 */
export function HoldTimer({ expiresAt }: { expiresAt?: string | null }) {
  const t = useTranslations('cart.hold');
  const locale = useLocale();
  // Null until mounted, so server and browser markup agree.
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    if (!expiresAt) return;
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [expiresAt]);

  const body = (() => {
    if (!expiresAt) return t('reassure');
    if (!now) return '';
    const left = holdRemaining(expiresAt, now);
    if (left.expired) return t('expired');
    const until = new Intl.DateTimeFormat(locale, {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'Asia/Dubai',
    }).format(new Date(expiresAt));
    return t('holding', { time: until, minutes: left.minutes });
  })();

  return (
    <div
      role={expiresAt ? 'timer' : 'status'}
      className="flex items-center gap-3 rounded-[14px] bg-peach px-[18px] py-3.5 text-[15px] font-medium leading-snug text-ink"
    >
      <Clock className="h-5 w-5 shrink-0 text-terracotta-deep" aria-hidden />
      <p>{body}</p>
    </div>
  );
}
