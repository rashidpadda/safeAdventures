import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';

export default async function NotFound() {
  const t = await getTranslations('notFound');
  return (
    <div className="border-b border-line bg-peach/60">
      <div className="mx-auto max-w-xl px-5 py-24 text-center sm:px-10">
        <h1 className="text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink [text-wrap:balance] lg:text-[44px]">
          {t('title')}
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-ink-muted lg:text-lg">{t('body')}</p>
        <Button asChild className="mt-6">
          <Link href="/">{t('cta')}</Link>
        </Button>
      </div>
    </div>
  );
}
