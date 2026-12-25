'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/routing';
import { cn } from '@/lib/cn';

/** Text link to the other language ("العربية" / "English"). Keeps the current path. */
export function LanguageSwitch({
  className,
  onNavigate,
}: {
  className?: string;
  onNavigate?: () => void;
}) {
  const t = useTranslations('nav');
  const locale = useLocale();
  const pathname = usePathname();
  const target = locale === 'ar' ? 'en' : 'ar';
  return (
    <Link
      href={pathname}
      locale={target}
      lang={target}
      hrefLang={target}
      onClick={onNavigate}
      aria-label={`${t('language')}: ${target === 'ar' ? t('arabic') : t('english')}`}
      className={cn(
        'inline-flex h-11 items-center justify-center rounded-xl px-3 text-sm font-semibold text-ink transition-colors hover:bg-stone',
        className,
      )}
    >
      {target === 'ar' ? t('arabic') : t('english')}
    </Link>
  );
}
