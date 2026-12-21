'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { Link } from '@/i18n/routing';
import { AccountShell } from './account-shell';

export function WishlistView({
  products,
}: {
  products: { slug: string; categorySlug: string; title: { en: string; ar: string } }[];
}) {
  const t = useTranslations('account');
  const locale = useLocale();
  const [slugs, setSlugs] = useState<string[]>([]);
  useEffect(() => {
    setSlugs(JSON.parse(localStorage.getItem('sa_wishlist') ?? '[]') as string[]);
  }, []);
  const saved = products.filter((product) => slugs.includes(product.slug));
  return (
    <AccountShell page="wishlist">
      <div className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="font-display text-5xl">{t('wishlist')}</h1>
        {saved.length === 0 ? (
          <p className="mt-4 text-ink-muted">{t('emptyWish')}</p>
        ) : (
          <ul className="mt-6 space-y-3">
            {saved.map((product) => (
              <li key={product.slug}>
                <Link href={`/${product.categorySlug}/${product.slug}`}>
                  {locale === 'ar' ? product.title.ar : product.title.en}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AccountShell>
  );
}
