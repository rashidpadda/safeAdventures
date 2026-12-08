'use client';

import type { CurrencyCode } from '@safeadventures/shared';
import { ArrowRight, CarFront, KeyRound, Plane, Sunset, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Link } from '@/i18n/routing';
import { Price } from './price';

export interface WelcomeOption {
  key: 'safari' | 'car' | 'airport' | 'driver';
  href: string;
  fromMinor: number;
}

const ICONS = { safari: Sunset, car: CarFront, airport: Plane, driver: KeyRound } as const;
/** Shown once per browser session, so returning to the home page does not open it again. */
const SEEN = 'sa_welcome_seen';

export function WelcomeChooser({
  options,
  currency,
  locale,
}: {
  options: WelcomeOption[];
  currency: CurrencyCode;
  locale: string;
}) {
  const t = useTranslations('welcome');
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (options.length < 2) return;
    try {
      if (sessionStorage.getItem(SEEN)) return;
    } catch {
      return;
    }
    setOpen(true);
  }, [options.length]);

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
      before?.focus?.();
    };
  }, [open]);

  function dismiss() {
    try {
      sessionStorage.setItem(SEEN, '1');
    } catch {
      // Private mode: the chooser simply shows again next visit.
    }
    setOpen(false);
  }

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-brand-700/70 p-0 backdrop-blur-sm motion-safe:animate-[fade-in_200ms_ease-out] sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) dismiss();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-title"
        className="relative max-h-[92dvh] w-full max-w-4xl overflow-y-auto rounded-t-[2rem] border border-white/10 bg-brand-500 px-5 pb-6 pt-10 text-white shadow-2xl sm:rounded-[2rem] sm:px-10 sm:pb-8"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={dismiss}
          aria-label={t('close')}
          className="absolute end-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white/10 transition hover:bg-white/20"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
        <p className="text-center text-xs font-semibold uppercase tracking-[0.3em] text-gold">
          {t('kicker')}
        </p>
        <h2 id="welcome-title" className="mt-3 text-center font-display text-3xl sm:text-5xl">
          {t('title')} <span className="italic text-gold rtl:not-italic">{t('titleAccent')}</span>
        </h2>
        <p className="mt-3 text-center text-white/75">{t('lead')}</p>
        <ul
          className={`mt-8 grid gap-3 sm:gap-4 ${options.length === 3 ? 'md:grid-cols-3' : 'sm:grid-cols-2'}`}
        >
          {options.map((option) => {
            const Icon = ICONS[option.key];
            return (
              <li key={option.key}>
                <Link
                  href={option.href}
                  onClick={dismiss}
                  className="group flex h-full gap-4 rounded-3xl border border-white/10 bg-white/[0.04] p-5 transition hover:border-gold hover:bg-white/[0.07] focus-visible:border-gold sm:flex-col sm:p-6"
                >
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(160deg,var(--accent),var(--gold))] text-brand-700 shadow-lg shadow-black/30 sm:h-16 sm:w-16">
                    <Icon className="h-7 w-7" aria-hidden />
                  </span>
                  <span className="flex flex-1 flex-col">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">
                      {t(`${option.key}Kicker`)}
                    </span>
                    <span className="mt-1 font-display text-2xl">{t(`${option.key}Title`)}</span>
                    <span className="mt-2 text-sm leading-6 text-white/70">
                      {t(`${option.key}Body`)}
                    </span>
                    <span className="mt-4 flex items-center justify-between gap-3 text-sm">
                      {option.fromMinor > 0 ? (
                        <span className="text-white/70">
                          {t('from')}{' '}
                          <Price
                            amountMinor={option.fromMinor}
                            currency={currency}
                            locale={locale}
                            className="font-semibold text-white"
                          />
                        </span>
                      ) : (
                        <span />
                      )}
                      <span className="inline-flex items-center gap-1 font-semibold text-gold">
                        {t('continue')}
                        <ArrowRight
                          className="h-4 w-4 transition group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                          aria-hidden
                        />
                      </span>
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          onClick={dismiss}
          className="mx-auto mt-6 block rounded-full px-4 py-2 text-sm text-white/75 underline-offset-4 hover:text-white hover:underline"
        >
          {t('skip')}
        </button>
      </div>
    </div>
  );
}
