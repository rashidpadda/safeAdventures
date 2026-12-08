'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';

export function SaveWish({ slug }: { slug: string }) {
  const t = useTranslations('product');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const wish = JSON.parse(localStorage.getItem('sa_wishlist') ?? '[]') as string[];
    setSaved(wish.includes(slug));
  }, [slug]);

  function toggle() {
    const wish = JSON.parse(localStorage.getItem('sa_wishlist') ?? '[]') as string[];
    const next = wish.includes(slug) ? wish.filter((item) => item !== slug) : [...wish, slug];
    localStorage.setItem('sa_wishlist', JSON.stringify(next));
    setSaved(next.includes(slug));
    window.dispatchEvent(new Event('sa-wishlist'));
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="rounded-full border border-sand-300 px-4 py-2 text-sm"
    >
      {saved ? t('saved') : t('save')}
    </button>
  );
}
