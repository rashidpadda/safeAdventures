'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight, Grid3x3, Rotate3d, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { GALLERY, GALLERY_TABS, type GalleryTab } from '@/content/desert';
import { useSiteSettings } from '@/components/site-settings';
import { photoSrc } from '@/lib/media';
import { cn } from '@/lib/cn';
import { SectionHeading } from './heading';

interface Item {
  id: string;
  image: string;
  category: Exclude<GalleryTab, 'all'>;
  tall?: boolean;
  alt: string;
}

function Lightbox({
  items,
  index,
  onIndex,
  onClose,
}: {
  items: Item[];
  index: number | null;
  onIndex: (index: number) => void;
  onClose: () => void;
}) {
  const t = useTranslations('landing.gallery');
  const start = useRef<number | null>(null);
  const open = index !== null;
  const item = open ? items[index] : undefined;
  const go = (step: number) => {
    if (index === null) return;
    onIndex((index + step + items.length) % items.length);
  };
  return (
    <Dialog.Root open={open} onOpenChange={(value) => (value ? null : onClose())}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-black/90 backdrop-blur-sm" />
        <Dialog.Content
          className="fixed inset-0 z-[71] grid place-items-center p-4 outline-none"
          onKeyDown={(event) => {
            const rtl = document.documentElement.dir === 'rtl';
            if (event.key === 'ArrowRight') go(rtl ? -1 : 1);
            if (event.key === 'ArrowLeft') go(rtl ? 1 : -1);
          }}
          onPointerDown={(event) => (start.current = event.clientX)}
          onPointerUp={(event) => {
            if (start.current === null) return;
            const dx = event.clientX - start.current;
            start.current = null;
            if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
          }}
        >
          <Dialog.Title className="sr-only">{item ? item.alt : ''}</Dialog.Title>
          <Dialog.Description className="sr-only">
            {index !== null ? t('counter', { index: index + 1, total: items.length }) : ''}
          </Dialog.Description>
          {item ? (
            <figure className="relative h-[80vh] w-full max-w-6xl">
              <Image
                key={item.id}
                src={photoSrc(item.image)}
                alt={item.alt}
                fill
                sizes="100vw"
                className="object-contain motion-safe:animate-[fade-in_0.3s_ease-out]"
              />
              <figcaption className="absolute inset-x-0 -bottom-8 text-center text-sm text-white/80">
                {item.alt} · {t('counter', { index: (index ?? 0) + 1, total: items.length })}
              </figcaption>
            </figure>
          ) : null}
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label={t('prev')}
            className="absolute start-3 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <ChevronLeft className="rtl:rotate-180" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label={t('next')}
            className="absolute end-3 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <ChevronRight className="rtl:rotate-180" aria-hidden />
          </button>
          <Dialog.Close
            aria-label={t('close')}
            className="absolute end-4 top-4 grid h-12 w-12 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X aria-hidden />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Photos on a rotating ring. Drag or use the arrows to turn it. */
function Carousel({ items, onOpen }: { items: Item[]; onOpen: (index: number) => void }) {
  const t = useTranslations('landing.gallery');
  const reduce = useReducedMotion();
  const [angle, setAngle] = useState(0);
  const drag = useRef<number | null>(null);
  const step = 360 / Math.max(items.length, 1);
  const radius = Math.round(150 / Math.tan(Math.PI / Math.max(items.length, 3))) + 40;
  useEffect(() => {
    if (reduce) return;
    const id = window.setInterval(() => setAngle((a) => a - step), 3500);
    return () => window.clearInterval(id);
  }, [reduce, step]);
  return (
    <div className="relative">
      <div
        className="relative mx-auto h-[360px] touch-pan-y [perspective:1400px]"
        onPointerDown={(e) => (drag.current = e.clientX)}
        onPointerUp={(e) => {
          if (drag.current === null) return;
          const dx = e.clientX - drag.current;
          drag.current = null;
          if (Math.abs(dx) > 30) setAngle((a) => a + (dx > 0 ? step : -step));
        }}
      >
        <div
          className="absolute left-1/2 top-1/2 h-[240px] w-[300px] transition-transform duration-1000 ease-out [transform-style:preserve-3d]"
          style={{
            transform: `translate(-50%,-50%) translateZ(-${radius}px) rotateY(${angle}deg)`,
          }}
        >
          {items.map((item, i) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpen(i)}
              aria-label={t('open', { name: item.alt })}
              className="absolute inset-0 overflow-hidden rounded-2xl border border-desert-gold/40 shadow-glow [backface-visibility:hidden]"
              style={{ transform: `rotateY(${i * step}deg) translateZ(${radius}px)` }}
            >
              <Image
                src={photoSrc(item.image)}
                alt=""
                fill
                sizes="300px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 flex justify-center gap-3">
        <button
          type="button"
          onClick={() => setAngle((a) => a + step)}
          aria-label={t('prev')}
          className="grid h-11 w-11 place-items-center rounded-full border border-desert-gold/60 text-gold-dark hover:bg-desert-gold hover:text-dusk"
        >
          <ChevronLeft className="rtl:rotate-180" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => setAngle((a) => a - step)}
          aria-label={t('next')}
          className="grid h-11 w-11 place-items-center rounded-full border border-desert-gold/60 text-gold-dark hover:bg-desert-gold hover:text-dusk"
        >
          <ChevronRight className="rtl:rotate-180" aria-hidden />
        </button>
      </div>
    </div>
  );
}

export function LandingGallery() {
  const t = useTranslations('landing.gallery');
  const reduce = useReducedMotion();
  const [tab, setTab] = useState<GalleryTab>('all');
  const [view, setView] = useState<'grid' | 'carousel'>('grid');
  const [open, setOpen] = useState<number | null>(null);
  const locale = useLocale();
  const { home } = useSiteSettings();
  // Photos chosen in the admin replace the built-in gallery.
  const all: Item[] = home.gallery.length
    ? home.gallery.map((item, index) => ({
        id: `${index}-${item.image}`,
        image: item.image,
        category: item.category,
        tall: item.tall,
        alt: (locale === 'ar' ? item.alt.ar : item.alt.en) || item.alt.en,
      }))
    : GALLERY.map((item) => ({ ...item, id: item.image, alt: t(`alt.${item.image}`) }));
  const items = all.filter((item) => tab === 'all' || item.category === tab);
  return (
    <section
      id="gallery"
      aria-labelledby="gallery-title"
      className="scroll-mt-20 bg-white py-24 text-ink"
    >
      <div className="mx-auto max-w-7xl px-4">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHeading id="gallery-title" kicker={t('kicker')} title={t('title')} />
          <div
            role="group"
            aria-label={t('view')}
            className="flex rounded-full border border-desert-gold/30 p-1"
          >
            {(['grid', 'carousel'] as const).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={view === key}
                onClick={() => setView(key)}
                className={cn(
                  'flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold',
                  view === key ? 'bg-desert-gold text-dusk' : 'text-ink-muted hover:text-gold-dark',
                )}
              >
                {key === 'grid' ? (
                  <Grid3x3 className="h-4 w-4" aria-hidden />
                ) : (
                  <Rotate3d className="h-4 w-4" aria-hidden />
                )}
                {t(key)}
              </button>
            ))}
          </div>
        </div>
        <div role="tablist" className="no-scrollbar mt-8 flex gap-2 overflow-x-auto">
          {GALLERY_TABS.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={cn(
                'shrink-0 rounded-full border px-5 py-2 text-sm font-semibold uppercase tracking-wider transition',
                tab === key
                  ? 'border-sunset bg-sunset text-jet'
                  : 'border-sand-300 text-ink-muted hover:border-desert-gold hover:text-gold-dark',
              )}
            >
              {t(`tabs.${key}`)}
            </button>
          ))}
        </div>

        <div className="mt-10">
          {items.length === 0 ? (
            <p className="rounded-3xl border border-sand-300 bg-sand-100 p-10 text-center text-lg text-ink-muted">
              {t('guestsEmpty')}
            </p>
          ) : view === 'carousel' ? (
            <Carousel key={tab} items={items} onOpen={setOpen} />
          ) : (
            <ul className="columns-1 gap-4 sm:columns-2 lg:columns-3 [&>li]:mb-4">
              <AnimatePresence mode="popLayout">
                {items.map((item, i) => (
                  <motion.li
                    key={item.id}
                    layout
                    className="break-inside-avoid"
                    initial={reduce ? false : { opacity: 0, scale: 0.9 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    exit={reduce ? undefined : { opacity: 0, scale: 0.9 }}
                    viewport={{ once: true, margin: '-40px' }}
                    transition={{ duration: 0.5, delay: (i % 3) * 0.08 }}
                  >
                    <button
                      type="button"
                      onClick={() => setOpen(i)}
                      aria-label={t('open', { name: item.alt })}
                      className={cn(
                        'group relative block w-full overflow-hidden rounded-2xl',
                        item.tall ? 'aspect-[3/4]' : 'aspect-[4/3]',
                      )}
                    >
                      <Image
                        src={photoSrc(item.image)}
                        alt=""
                        fill
                        sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw"
                        className="object-cover transition duration-700 group-hover:scale-110"
                      />
                      <span className="absolute inset-0 bg-gradient-to-t from-jet/85 via-jet/10 to-transparent opacity-25 transition group-hover:opacity-100" />
                      <span className="absolute inset-x-4 bottom-3 translate-y-2 text-start text-sm font-semibold opacity-0 transition group-hover:translate-y-0 group-hover:opacity-100">
                        {item.alt}
                      </span>
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </div>
      <Lightbox items={items} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />
    </section>
  );
}
