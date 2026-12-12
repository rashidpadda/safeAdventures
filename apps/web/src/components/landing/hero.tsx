'use client';

import { Footprints, Play } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { HERO_STATS } from '@/content/desert';
import { useSiteSettings } from '@/components/site-settings';
import { SandParticles } from './effects';
import { CountUp } from './motion';
import { BackgroundVideo, VideoLightbox } from './video';

/** Splits the headline so each letter (or each word in Arabic, where letters join) drops in. */
function DropHeadline({ text, locale }: { text: string; locale: string }) {
  const words = text.split(' ');
  let index = 0;
  return (
    <h1
      aria-label={text}
      className="font-display text-[clamp(3.4rem,11vw,9.5rem)] uppercase leading-[0.88] text-white drop-shadow-[0_6px_30px_rgba(0,0,0,0.45)]"
    >
      {words.map((word, w) => {
        const pieces = locale === 'ar' ? [word] : Array.from(word);
        const start = index;
        index += pieces.length;
        return (
          <span key={w} aria-hidden className="relative me-[0.22em] inline-block whitespace-nowrap">
            {pieces.map((piece, i) => (
              <span
                key={i}
                className={`drop-letter ${w === words.length - 1 ? 'text-sunset-gradient' : ''}`}
                style={{ animationDelay: `${0.25 + (start + i) * 0.06}s` }}
              >
                {piece}
              </span>
            ))}
            <span
              className="dust-puff"
              style={{ animationDelay: `${0.45 + (start + pieces.length - 1) * 0.06}s` }}
            />
          </span>
        );
      })}
    </h1>
  );
}

export function LandingHero({ title, subtitle }: { title: string; subtitle: string }) {
  const t = useTranslations('landing.hero');
  const locale = useLocale();
  const [trailer, setTrailer] = useState(false);
  const { home } = useSiteSettings();
  const heroVideo = home.videos.hero || 'hero-dune-bashing';
  const trailerVideo = home.videos.trailer || 'trailer';
  // Figures set in the admin replace the built-in ones.
  const stats = home.stats.length
    ? home.stats.map((stat, index) => ({
        key: String(index),
        value: stat.value,
        decimals: stat.decimals,
        suffix: stat.suffix,
        label: (locale === 'ar' ? stat.label.ar : stat.label.en) || stat.label.en,
      }))
    : HERO_STATS.map((stat) => ({ ...stat, label: t(`stats.${stat.key}`) }));
  return (
    <section className="relative isolate flex min-h-[calc(100svh-4rem)] flex-col justify-end overflow-hidden bg-dusk text-white">
      <div className="absolute inset-0 -z-20">
        <BackgroundVideo name={heroVideo} eager />
      </div>
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(10,10,10,0.35)_0%,rgba(10,10,10,0)_35%,rgba(10,10,10,0.25)_60%,rgba(10,10,10,0.8)_100%)]"
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_70%_20%,rgba(212,175,55,0.35),transparent_60%)]"
      />
      <SandParticles className="-z-10" />

      <div className="mx-auto w-full max-w-7xl px-4 pb-10 pt-28">
        <DropHeadline text={title} locale={locale} />
        <p className="mt-5 max-w-2xl text-lg text-dune motion-safe:animate-[fade-in_1s_ease-out_1.2s_both] md:text-2xl">
          {subtitle}
        </p>
        <div className="mt-8 flex flex-wrap gap-4 motion-safe:animate-[fade-in_1s_ease-out_1.5s_both]">
          <a
            href="#packages"
            className="btn-heat inline-flex h-14 items-center rounded-full px-8 font-display text-lg uppercase tracking-wider"
          >
            {t('book')}
          </a>
          <button
            type="button"
            onClick={() => setTrailer(true)}
            className="glass inline-flex h-14 items-center gap-3 rounded-full px-6 font-display text-lg uppercase tracking-wider text-white transition hover:bg-white/20"
          >
            <span className="relative grid h-9 w-9 place-items-center rounded-full bg-desert-gold text-dusk">
              <Play className="h-4 w-4 fill-current" aria-hidden />
            </span>
            {t('trailer')}
          </button>
        </div>

        <ul className="mt-12 grid grid-cols-2 gap-3 md:grid-cols-4">
          {stats.map((stat) => (
            <li key={stat.key} className="glass-dark rounded-2xl px-4 py-4">
              <CountUp
                value={stat.value}
                decimals={stat.decimals}
                suffix={stat.suffix}
                locale={locale}
                className="block font-poster text-4xl text-desert-gold md:text-5xl"
              />
              <span className="text-sm text-white/80">{stat.label}</span>
            </li>
          ))}
        </ul>

        <a
          href="#intro"
          className="mx-auto mt-10 flex w-fit flex-col items-center gap-1 text-xs uppercase tracking-[0.3em] text-white/70 hover:text-desert-gold"
        >
          <Footprints
            className="h-7 w-7 rotate-180 motion-safe:animate-[footprint_1.6s_ease-in-out_infinite]"
            aria-hidden
          />
          {t('scroll')}
        </a>
      </div>

      <VideoLightbox
        open={trailer}
        onOpenChange={setTrailer}
        name={trailerVideo}
        label={t('videoLabel')}
        closeLabel={t('close')}
      />
    </section>
  );
}
