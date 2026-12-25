'use client';

import { Heart } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';
import { readWishlist, toggleWish } from '@/lib/wishlist-sync';

/** "Save" pill (desktop product header). Same `sa_wishlist` store and event as the heart buttons. */
export function SaveWish({ slug, className }: { slug: string; className?: string }) {
  const t = useTranslations('product');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const sync = () => {
      setSaved(readWishlist().includes(slug));
    };
    sync();
    window.addEventListener('sa-wishlist', sync);
    return () => window.removeEventListener('sa-wishlist', sync);
  }, [slug]);

  function toggle() {
    void toggleWish(slug);
  }

  return (
    <button
      type="button"
      aria-pressed={saved}
      onClick={toggle}
      className={cn(
        'inline-flex h-11 items-center gap-2 rounded-full border border-line-strong px-[18px] text-sm font-medium text-ink transition-colors hover:bg-stone',
        className,
      )}
    >
      <Heart className={cn('h-4 w-4', saved && 'fill-terracotta text-terracotta')} aria-hidden />
      {saved ? t('saved') : t('save')}
    </button>
  );
}
