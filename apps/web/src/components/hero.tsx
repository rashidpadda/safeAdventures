'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link } from '@/i18n/routing';
import { Button } from './ui/button';

const slides = [1, 2, 3] as const;

export function Hero() {
  const t = useTranslations('hero');
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => setIndex((value) => (value + 1) % slides.length), 7000);
    return () => clearInterval(timer);
  }, [paused]);

  const n = slides[index] ?? 1;
  return (
    <section className="relative overflow-hidden bg-sand-100" aria-roledescription="carousel">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-16 md:grid-cols-2 md:py-24">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand-500">
            {t(`kicker${n}`)}
          </p>
          <h1 className="mt-3 font-display text-5xl leading-tight text-ink md:text-6xl">
            {t(`title${n}`)}
          </h1>
          <p className="mt-4 max-w-xl text-lg text-ink-muted">{t(`body${n}`)}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="cta" size="lg">
              <Link href={t(`href${n}`)}>{t(`cta${n}`)}</Link>
            </Button>
            <Button type="button" variant="outline" onClick={() => setPaused((value) => !value)}>
              {paused ? t('play') : t('pause')}
            </Button>
          </div>
          <div className="mt-6 flex gap-2">
            {slides.map((slide, slideIndex) => (
              <button
                key={slide}
                aria-label={t('slide', { n: slide })}
                aria-current={slideIndex === index ? 'true' : undefined}
                className={`h-2.5 w-8 rounded-full ${slideIndex === index ? 'bg-brand-500' : 'bg-sand-300'}`}
                onClick={() => setIndex(slideIndex)}
              />
            ))}
          </div>
        </div>
        <div
          className="aspect-[4/3] overflow-hidden rounded-[2rem] bg-brand-700 shadow-card"
          aria-hidden
        >
          <div className="h-full w-full bg-[radial-gradient(circle_at_70%_20%,var(--accent),transparent_28%),linear-gradient(160deg,var(--brand-700),var(--brand-500)_55%,var(--sand-100))]" />
        </div>
      </div>
      <div className="absolute bottom-4 end-4 hidden gap-2 md:flex">
        <button
          className="rounded-full bg-white px-3 py-2 text-sm"
          onClick={() => setIndex((value) => (value + 2) % 3)}
        >
          {t('prev')}
        </button>
        <button
          className="rounded-full bg-white px-3 py-2 text-sm"
          onClick={() => setIndex((value) => (value + 1) % 3)}
        >
          {t('next')}
        </button>
      </div>
    </section>
  );
}
