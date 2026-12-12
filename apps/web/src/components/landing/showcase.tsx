'use client';

import { Play } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useSiteSettings } from '@/components/site-settings';
import { Reveal, RevealItem } from './motion';
import { BackgroundVideo, VideoLightbox } from './video';

export function LandingShowcase() {
  const t = useTranslations('landing.showcase');
  const [open, setOpen] = useState(false);
  const trailer = useSiteSettings().home.videos.trailer || 'trailer';
  const chips = Object.values(t.raw('chips') as Record<string, string>);
  return (
    <section
      aria-labelledby="showcase-title"
      className="relative isolate overflow-hidden bg-white text-ink"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-24 lg:grid-cols-[1.4fr_1fr]">
        <div className="relative aspect-video overflow-hidden rounded-3xl border border-desert-gold/40 shadow-glow">
          <BackgroundVideo name={trailer} />
          <div aria-hidden className="absolute inset-0 bg-dusk/10" />
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="absolute inset-0 grid place-items-center focus-visible:outline focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-desert-gold"
            aria-label={t('play')}
          >
            <span className="relative grid h-24 w-24 place-items-center rounded-full bg-sunset text-jet shadow-glow transition hover:scale-110">
              <span aria-hidden className="pulse-ring absolute inset-0 rounded-full" />
              <Play className="relative h-10 w-10 fill-current ms-1" aria-hidden />
            </span>
          </button>
        </div>
        <Reveal>
          <RevealItem>
            <h2
              id="showcase-title"
              className="font-display text-6xl uppercase leading-none md:text-8xl"
            >
              <span className="text-gold-ink">{t('title')}</span>
            </h2>
          </RevealItem>
          <RevealItem>
            <p className="mt-6 font-kufi text-2xl text-ink md:text-3xl">{t('tagline')}</p>
          </RevealItem>
          <RevealItem>
            <ul className="mt-8 flex flex-wrap gap-2">
              {chips.map((chip) => (
                <li
                  key={chip}
                  className="rounded-full border border-desert-gold/60 px-4 py-1.5 text-sm text-gold-dark"
                >
                  {chip}
                </li>
              ))}
            </ul>
          </RevealItem>
        </Reveal>
      </div>
      <VideoLightbox
        open={open}
        onOpenChange={setOpen}
        name={trailer}
        label={t('play')}
        closeLabel={t('close')}
      />
    </section>
  );
}
