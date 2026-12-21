'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

/**
 * Polite live region for a failed wishlist sync: the heart was put back, and this says why. It
 * shows for a few seconds so it never covers the page for long, and screen readers hear it.
 */
export function WishlistNotice() {
  const t = useTranslations('wishlistPage');
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let timer: number | undefined;
    const show = () => {
      setVisible(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setVisible(false), 5000);
    };
    window.addEventListener('sa-wishlist-error', show);
    return () => {
      window.removeEventListener('sa-wishlist-error', show);
      window.clearTimeout(timer);
    };
  }, []);
  return (
    <div role="status" aria-live="polite" className="contents">
      {visible ? (
        <p
          className="fixed inset-x-4 z-[75] mx-auto max-w-md rounded-2xl bg-ink px-4 py-3 text-center text-sm font-medium text-surface shadow-card"
          style={{
            bottom: 'calc(5.5rem + var(--banner-h, 0px) + env(safe-area-inset-bottom, 0px))',
          }}
        >
          {t('syncFailed')}
        </p>
      ) : null}
    </div>
  );
}
