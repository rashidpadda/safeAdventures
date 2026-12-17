'use client';

import { Heart } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';

const KEY = 'sa_wishlist';
const read = () => JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[];

/** Heart toggle for the shared wishlist (same `sa_wishlist` store and `sa-wishlist` event as the product page). */
export function WishHeart({
  slug,
  saveLabel,
  savedLabel,
  className,
}: {
  slug: string;
  saveLabel: string;
  savedLabel: string;
  className?: string;
}) {
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const sync = () => setSaved(read().includes(slug));
    sync();
    window.addEventListener('sa-wishlist', sync);
    return () => window.removeEventListener('sa-wishlist', sync);
  }, [slug]);

  function toggle() {
    const wish = read();
    const next = wish.includes(slug) ? wish.filter((item) => item !== slug) : [...wish, slug];
    localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event('sa-wishlist'));
  }

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? savedLabel : saveLabel}
      onClick={toggle}
      className={cn(
        'relative z-10 grid h-11 w-11 place-items-center rounded-full text-ink transition-colors hover:bg-stone',
        className,
      )}
    >
      <Heart className={cn('h-5 w-5', saved && 'fill-terracotta text-terracotta')} aria-hidden />
    </button>
  );
}
