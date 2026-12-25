import { ArrowRight, MapPin, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { directionsHref } from './contact-cards';
import { Button } from './ui/button';

/**
 * Side column of the contact page: the office (only with a configured address) and the
 * "Already booked?" card. The free-pickup card stays out until the pickup area is confirmed.
 */
export function ContactAside({ address }: { address: string }) {
  const t = useTranslations('contact.aside');
  return (
    <div className="space-y-4">
      {address ? (
        <section
          aria-labelledby="contact-office"
          className="rounded-3xl bg-surface p-6 shadow-card ring-1 ring-line"
        >
          <h2
            id="contact-office"
            className="flex items-center gap-2 text-lg font-extrabold text-ink"
          >
            <MapPin className="h-5 w-5 text-terracotta-deep" aria-hidden />
            {t('officeTitle')}
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{address}</p>
          <Button
            asChild
            variant="ghost"
            className="mt-4 h-12 w-full bg-stone text-ink hover:bg-line sm:w-auto"
          >
            <a href={directionsHref(address)} target="_blank" rel="noopener noreferrer">
              {t('directions')}
            </a>
          </Button>
        </section>
      ) : null}
      <section aria-labelledby="contact-booked" className="rounded-3xl bg-ink p-6 text-surface">
        <h2 id="contact-booked" className="flex items-center gap-2 text-lg font-extrabold">
          <Search className="h-5 w-5" aria-hidden />
          {t('bookedTitle')}
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-surface/80">{t('bookedText')}</p>
        <Button asChild className="mt-4 h-12 w-full sm:w-auto">
          <Link href="/find-booking">
            {t('bookedCta')}
            <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
          </Link>
        </Button>
      </section>
    </div>
  );
}
