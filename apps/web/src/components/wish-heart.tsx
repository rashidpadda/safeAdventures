'use client';

import { Heart } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { readWishlist, toggleWish } from '@/lib/wishlist-sync';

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
    const sync = () => setSaved(readWishlist().includes(slug));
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
