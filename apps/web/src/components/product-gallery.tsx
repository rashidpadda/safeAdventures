'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { Images, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { ExperiencePhoto } from './experience-photo';
import { WishHeart } from './wish-heart';

/**
 * Product photos. From `lg`: one large image and two stacked (board), with "Show all photos"
 * opening a lightbox. Below `lg`: one swipeable full-width image (scroll-snap) with the wishlist
 * heart over it and a small "1/N" counter. With one photo only the large image shows, without the
 * lightbox button and counter; the catalog has a single photo per product today.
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
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLUListElement>(null);
  const many = images.length > 1;
  const [main, second, third] = images;

  function onScroll() {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    // scrollLeft is negative in RTL.
    setIndex(Math.min(images.length - 1, Math.round(Math.abs(el.scrollLeft) / el.clientWidth)));
  }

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
              <ExperiencePhoto
                kind={key}
                title={i === 0 ? title : ''}
                sizes="100vw"
                priority={i === 0}
              />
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

      {/* Desktop: 8fr / 4fr with two stacked. */}
      <div
        className={cn(
          'hidden h-[560px] gap-4 lg:grid',
          many ? 'grid-cols-[minmax(0,8fr)_minmax(0,4fr)]' : 'grid-cols-1',
        )}
      >
        <div className="relative overflow-hidden rounded-2xl bg-ink">
          <ExperiencePhoto
            kind={main ?? ''}
            title={title}
            sizes="(min-width:1320px) 800px, 60vw"
            priority
          />
          {many ? (
            <Dialog.Root>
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
                  className="fixed inset-x-4 inset-y-6 z-50 mx-auto flex max-w-5xl flex-col overflow-hidden rounded-3xl bg-surface shadow-card focus:outline-none"
                >
                  <div className="flex items-center justify-between px-5 py-3">
                    <Dialog.Title className="text-lg font-extrabold text-ink">
                      {t('allPhotos')}
                    </Dialog.Title>
                    <Dialog.Close
                      aria-label={t('close')}
                      className="grid h-11 w-11 place-items-center rounded-xl bg-stone text-ink"
                    >
                      <X className="h-5 w-5" aria-hidden />
                    </Dialog.Close>
                  </div>
                  <ul className="grid gap-3 overflow-y-auto px-5 pb-5">
                    {images.map((key, i) => (
                      <li
                        key={`${key}-${i}`}
                        className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-ink"
                      >
                        <ExperiencePhoto
                          kind={key}
                          title={i === 0 ? title : ''}
                          sizes="(min-width:1024px) 960px, 100vw"
                        />
                      </li>
                    ))}
                  </ul>
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
          ) : null}
        </div>
        {many ? (
          <div className={cn('grid gap-4', third ? 'grid-rows-2' : 'grid-rows-1')}>
            {[second, third]
              .filter((key): key is string => Boolean(key))
              .map((key, i) => (
                <div key={i} className="relative overflow-hidden rounded-2xl bg-ink">
                  <ExperiencePhoto kind={key} title="" sizes="(min-width:1320px) 420px, 30vw" />
                </div>
              ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
