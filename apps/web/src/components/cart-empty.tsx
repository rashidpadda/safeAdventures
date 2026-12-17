import { ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { Button } from './ui/button';

/** Empty cart (not on the board): a calm card with a link back to the safaris. */
export function CartEmpty({ browseHref }: { browseHref: string }) {
  const t = useTranslations('cart.emptyState');
  return (
    <div className="mx-auto max-w-[560px] rounded-3xl bg-surface p-8 text-center shadow-card ring-1 ring-line sm:p-12">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-peach text-terracotta-deep">
        <ShoppingBag className="h-8 w-8" strokeWidth={1.6} aria-hidden />
      </span>
      <h2 className="mt-6 text-2xl font-extrabold tracking-tight text-ink">{t('title')}</h2>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{t('text')}</p>
      <Button asChild className="mt-7 h-[54px] px-8" variant="primary">
        <Link href={browseHref}>{t('browse')}</Link>
      </Button>
    </div>
  );
}
