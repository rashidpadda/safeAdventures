import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { Button } from './ui/button';

/** Shown in place of the trade application once it has been received. */
export function TradeFormSuccess() {
  const t = useTranslations('tradeForm');
  return (
    <div
      role="status"
      className="mt-6 rounded-3xl bg-surface p-6 text-center shadow-card ring-1 ring-line sm:p-8"
    >
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-success/15 text-success">
        <Check className="h-6 w-6" aria-hidden />
      </span>
      <p className="mt-4 text-xl font-extrabold text-ink">{t('sentTitle')}</p>
      <p className="mx-auto mt-2 max-w-[44ch] text-[15px] leading-relaxed text-ink-muted">
        {t('sentText')}
      </p>
      <Button asChild variant="ghost" className="mt-5 h-12 bg-stone text-ink hover:bg-line">
        <Link href="/">{t('home')}</Link>
      </Button>
    </div>
  );
}
