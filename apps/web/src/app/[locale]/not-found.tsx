import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/routing';

export default async function NotFound() {
  const t = await getTranslations('notFound');
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="font-display text-5xl">{t('title')}</h1>
      <p className="mt-4 text-ink-muted">{t('body')}</p>
      <Link
        href="/"
        className="mt-6 inline-flex h-11 items-center rounded-full bg-brand-500 px-5 font-semibold text-white"
      >
        {t('cta')}
      </Link>
    </div>
  );
}
