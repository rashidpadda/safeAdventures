'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { formatMoney } from '@safeadventures/shared';
import { Check, MessageCircle, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { Link } from '@/i18n/routing';
import { photoSrc } from '@/lib/media';
import { useSiteSettings, whatsappHref } from './site-settings';
import { Button } from './ui/button';

export interface AddedSummary {
  title: string;
  /** Photo key. */
  image: string;
  /** Option name and, when known, the time, for example "Shared 4x4 seat · 14:30". */
  option: string;
  /** Formatted date. */
  dateText: string;
  /** Guests, for example "2 adults". */
  paxText: string;
  /** Charged total in AED minor units. */
  totalMinor: number;
  /** Where "Keep browsing" goes. */
  browseHref: string;
}

/**
 * "Added to your cart": product, option, date, guests, total, Go to checkout, Keep browsing and
 * a WhatsApp question. One component for every breakpoint: a bottom sheet on phones, a centred
 * card from `lg`.
 */
export function AddedToCartSheet({
  summary,
  onClose,
}: {
  /** The sheet is open while there is a summary. */
  summary: AddedSummary | null;
  onClose: () => void;
}) {
  const t = useTranslations('product.added');
  const locale = useLocale();
  const settings = useSiteSettings();
  return (
    <Dialog.Root open={Boolean(summary)} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-ink/50 motion-safe:animate-[fade-in_0.2s_ease-out]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-[70] max-h-[92dvh] overflow-y-auto rounded-t-[28px] bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-card focus:outline-none lg:inset-x-auto lg:bottom-auto lg:start-1/2 lg:top-1/2 lg:w-[440px] lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-3xl lg:p-7 rtl:lg:translate-x-1/2"
        >
          {summary ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <Dialog.Title className="flex items-center gap-3 text-xl font-extrabold text-ink">
                  <span
                    aria-hidden
                    className="grid h-8 w-8 place-items-center rounded-full bg-success text-white"
                  >
                    <Check className="h-4 w-4" strokeWidth={3} />
                  </span>
                  {t('title')}
                </Dialog.Title>
                <Dialog.Close
                  aria-label={t('close')}
                  className="grid h-11 w-11 place-items-center rounded-xl bg-stone text-ink"
                >
                  <X className="h-5 w-5" aria-hidden />
                </Dialog.Close>
              </div>
              <div className="mt-5 flex gap-4 rounded-2xl bg-ivory p-3 ring-1 ring-line">
                <div className="relative h-[84px] w-[84px] shrink-0 overflow-hidden rounded-xl bg-ink">
                  <Image
                    src={photoSrc(summary.image)}
                    alt=""
                    fill
                    sizes="84px"
                    className="object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-base font-bold leading-snug text-ink">{summary.title}</p>
                  <p className="mt-1 text-[13px] leading-snug text-ink-muted">
                    {summary.option} · {summary.dateText}
                  </p>
                  <p className="mt-0.5 text-[13px] leading-snug text-ink-muted">
                    {summary.paxText}
                  </p>
                  <p className="mt-1.5 text-base font-extrabold text-ink">
                    {formatMoney(summary.totalMinor, 'AED', locale, { trimWhole: true })}
                  </p>
                </div>
              </div>
              <Button asChild className="mt-5 h-14 w-full" variant="primary">
                <Link href="/checkout">{t('checkout')}</Link>
              </Button>
              <Link
                href={summary.browseHref}
                className="mt-1 flex min-h-12 items-center justify-center text-[15px] font-semibold text-ink underline underline-offset-4"
              >
                {t('browse')}
              </Link>
              <div className="mt-3 border-t border-line pt-4">
                <Button asChild className="h-12 w-full" variant="whatsapp">
                  <a
                    href={whatsappHref(settings, `${summary.title}`)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="h-[18px] w-[18px]" aria-hidden />
                    {t('whatsapp')}
                  </a>
                </Button>
              </div>
            </>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
