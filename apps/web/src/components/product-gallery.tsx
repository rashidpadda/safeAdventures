'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, Images, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState, type KeyboardEvent } from 'react';
import { arrowDelta, galleryLayout, stepIndex } from '@/lib/gallery';
import { ExperiencePhoto } from './experience-photo';
import { WishHeart } from './wish-heart';

/**
 * Product photos. From `lg`: a large image, plus one beside it (2 photos) or two stacked (3 or
 * more), with "Show all photos" opening a lightbox (Radix Dialog: Esc closes, focus returns to the
 * button, arrow keys step through the photos). Below `lg`: one swipeable full-width image
 * (scroll-snap) with the wishlist heart over it. With one photo there is no lightbox button and no
 * counter. The catalog has a single photo per product today.
 */
export function ProductGallery({
  images,
  title,
  slug,
}: {
  /** Photo keys: the main one first. */
  images: readonly string[];
  title: string;
  slug: string;
}) {
  const t = useTranslations('product.gallery');
  const locale = useLocale();
  const rtl = locale === 'ar';
  const [index, setIndex] = useState(0);
  const [lightbox, setLightbox] = useState(0);
  const track = useRef<HTMLUListElement>(null);
  const layout = galleryLayout(images.length);
  const many = layout !== 'single';
  const alt = (i: number) => (i === 0 ? title : t('photoAlt', { title, current: i + 1 }));

  function onScroll() {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    // scrollLeft is negative in RTL.
    setIndex(Math.min(images.length - 1, Math.round(Math.abs(el.scrollLeft) / el.clientWidth)));
  }

  function onLightboxKey(event: KeyboardEvent) {
    const delta = arrowDelta(event.key, rtl);
    if (!delta) return;
    event.preventDefault();
    setLightbox((current) => stepIndex(current, delta, images.length));
  }

  const [main, second, third] = images;
  return (
    <div>
      {/* Phones and tablets: swipeable. */}
      <div className="relative lg:hidden">
        <ul
          ref={track}
          onScroll={onScroll}
          aria-label={t('label')}
          className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto rounded-[20px] bg-ink"
        >
          {images.map((key, i) => (
            <li
              key={`${key}-${i}`}
              aria-label={t('photoOf', { current: i + 1, total: images.length })}
              className="relative aspect-[4/3] w-full shrink-0 snap-center sm:aspect-[16/9]"
            >
              <ExperiencePhoto kind={key} title={alt(i)} sizes="100vw" priority={i === 0} />
            </li>
          ))}
        </ul>
        <WishHeart
          slug={slug}
          saveLabel={t('save')}
          savedLabel={t('saved')}
          className="absolute end-3 top-3 bg-white/90 shadow-card"
        />
        {many ? (
          <p
            aria-live="polite"
            dir="ltr"
            className="pointer-events-none absolute bottom-3 end-3 rounded-full bg-ink/70 px-3 py-1 text-xs font-bold tabular-nums text-white"
          >
            {index + 1}/{images.length}
          </p>
        ) : null}
      </div>

      {/* Desktop. */}
      <div
        className={
          many
            ? 'hidden h-[560px] grid-cols-[minmax(0,8fr)_minmax(0,4fr)] gap-4 lg:grid'
            : 'hidden h-[560px] grid-cols-1 lg:grid'
        }
      >
        <div className="relative overflow-hidden rounded-2xl bg-ink">
          <ExperiencePhoto
            kind={main ?? ''}
            title={alt(0)}
            sizes="(min-width:1320px) 800px, 60vw"
            priority
          />
          {many ? (
            <Dialog.Root onOpenChange={(open) => open && setLightbox(0)}>
              <Dialog.Trigger asChild>
                <button
                  type="button"
                  className="absolute bottom-5 end-5 inline-flex h-11 items-center gap-2 rounded-full bg-white/95 px-5 text-[13px] font-medium text-ink shadow-card transition-colors hover:bg-white"
                >
                  <Images className="h-4 w-4" aria-hidden />
                  {t('showAll')}
                </button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/80 motion-safe:animate-[fade-in_0.2s_ease-out]" />
                <Dialog.Content
                  aria-describedby={undefined}
                  onKeyDown={onLightboxKey}
                  className="fixed inset-x-4 inset-y-6 z-50 mx-auto flex max-w-5xl flex-col overflow-hidden rounded-3xl bg-surface shadow-card focus:outline-none"
                >
                  <div className="flex items-center justify-between px-5 py-3">
                    <Dialog.Title className="text-lg font-extrabold text-ink">
                      {t('allPhotos')}
                      <span dir="ltr" className="ms-3 text-sm font-medium text-ink-muted">
                        {lightbox + 1}/{images.length}
                      </span>
                    </Dialog.Title>
                    <Dialog.Close
                      aria-label={t('close')}
                      className="grid h-11 w-11 place-items-center rounded-xl bg-stone text-ink"
                    >
                      <X className="h-5 w-5" aria-hidden />
                    </Dialog.Close>
                  </div>
                  <div className="relative mx-5 mb-5 min-h-0 flex-1 overflow-hidden rounded-2xl bg-ink">
                    <ExperiencePhoto
                      kind={images[lightbox] ?? ''}
                      title={alt(lightbox)}
                      sizes="(min-width:1024px) 960px, 100vw"
                    />
                    {(
                      [
                        [-1, t('previous'), 'start-3', ChevronLeft],
                        [1, t('next'), 'end-3', ChevronRight],
                      ] as const
                    ).map(([delta, label, side, Icon]) => (
                      <button
                        key={delta}
                        type="button"
                        aria-label={label}
                        onClick={() => setLightbox((c) => stepIndex(c, delta, images.length))}
                        className={`absolute top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-card ${side}`}
                      >
                        <Icon className="h-5 w-5 rtl:-scale-x-100" aria-hidden />
                      </button>
                    ))}
                  </div>
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
          ) : null}
        </div>
        {many ? (
          <div className={third ? 'grid grid-rows-2 gap-4' : 'grid grid-rows-1 gap-4'}>
            {[second, third].map((key, i) =>
              key ? (
                <div key={i} className="relative overflow-hidden rounded-2xl bg-ink">
                  <ExperiencePhoto
                    kind={key}
                    title={alt(i + 1)}
                    sizes="(min-width:1320px) 420px, 30vw"
                  />
                </div>
              ) : null,
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
