import { FileText, MessageCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { WhatsAppLink } from './site-settings';
import { Button } from './ui/button';

/** "What you can do" with a found booking. Cancelling is not offered: the order page has no such action. */
export function FindBookingActions() {
  const t = useTranslations('findBooking.actions');
  return (
    <section
      aria-labelledby="find-actions"
      className="rounded-3xl bg-surface p-6 shadow-card ring-1 ring-line"
    >
      <h2 id="find-actions" className="text-lg font-extrabold text-ink">
        {t('title')}
      </h2>
      <ul className="mt-4 space-y-4">
        <li className="flex items-start gap-3.5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-peach text-terracotta-deep">
            <FileText className="h-5 w-5" aria-hidden />
          </span>
          <span>
            <span className="block text-[15px] font-bold text-ink">{t('voucher')}</span>
            <span className="block text-sm leading-relaxed text-ink-muted">{t('voucherText')}</span>
          </span>
        </li>
        <li className="flex items-start gap-3.5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-whatsapp/20 text-whatsapp-ink">
            <MessageCircle className="h-5 w-5" aria-hidden />
          </span>
          <span className="text-sm leading-relaxed text-ink-muted">
            {t('change')}{' '}
            <WhatsAppLink className="inline-flex min-h-11 items-center font-bold text-ink underline underline-offset-4">
              {t('changeLink')}
            </WhatsAppLink>
          </span>
        </li>
      </ul>
      <p className="mt-4 border-t border-line pt-4 text-sm text-ink-muted">
        {t('account')}{' '}
        <Link
          href="/login"
          className="inline-flex min-h-11 min-w-11 items-center font-bold text-ink underline underline-offset-4"
        >
          {t('login')}
        </Link>
      </p>
    </section>
  );
}

/** "Lost your reference?" card with the green WhatsApp button. */
export function FindBookingLost() {
  const t = useTranslations('findBooking.lost');
  return (
    <section aria-labelledby="find-lost" className="rounded-3xl bg-peach p-6 ring-1 ring-line">
      <h2 id="find-lost" className="text-lg font-extrabold text-ink">
        {t('title')}
      </h2>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{t('text')}</p>
      <Button asChild variant="whatsapp" className="mt-4 h-12 w-full sm:w-auto">
        <WhatsAppLink>
          <MessageCircle className="h-5 w-5" aria-hidden />
          {t('cta')}
        </WhatsAppLink>
      </Button>
    </section>
  );
}
