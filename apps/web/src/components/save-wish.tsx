'use client';

import { Heart } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';

/** "Save" pill (desktop product header). Same `sa_wishlist` store and event as the heart buttons. */
export function SaveWish({ slug, className }: { slug: string; className?: string }) {
  const t = useTranslations('product');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const sync = () => {
      const wish = JSON.parse(localStorage.getItem('sa_wishlist') ?? '[]') as string[];
      setSaved(wish.includes(slug));
    };
    sync();
    window.addEventListener('sa-wishlist', sync);
    return () => window.removeEventListener('sa-wishlist', sync);
  }, [slug]);

  function toggle() {
    const wish = JSON.parse(localStorage.getItem('sa_wishlist') ?? '[]') as string[];
    const next = wish.includes(slug) ? wish.filter((item) => item !== slug) : [...wish, slug];
    localStorage.setItem('sa_wishlist', JSON.stringify(next));
    window.dispatchEvent(new Event('sa-wishlist'));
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
