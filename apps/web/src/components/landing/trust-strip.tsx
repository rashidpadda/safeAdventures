import { BadgeCheck, CalendarCheck, Car, Lock, Receipt, Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { HOME_PLACEHOLDERS } from '@/content/home-placeholders';
import { cn } from '@/lib/cn';
import { hasToken } from '@/lib/placeholders';

/**
 * Reassurance strip under the hero: 1 column under 390px, 2 on phones, 3 on tablets, up to 6 on desktop.
 * The rating line is left out until it has real figures.
 */
export function LandingTrustStrip() {
  const t = useTranslations('home.trust');
  const items = [
    { key: 'cancel', Icon: CalendarCheck, text: t('cancel') },
    { key: 'payment', Icon: Lock, text: t('payment') },
    { key: 'vat', Icon: Receipt, text: t('vat') },
    {
      key: 'rating',
      Icon: Star,
      text: t('rating', {
        rating: HOME_PLACEHOLDERS.rating,
        count: HOME_PLACEHOLDERS.reviewCount,
      }),
    },
    { key: 'licensed', Icon: BadgeCheck, text: t('licensed') },
    { key: 'pickup', Icon: Car, text: t('pickup') },
  ].filter((item) => !hasToken(item.text));
  return (
    <section aria-label={t('label')} className="border-y border-line bg-surface">
      <ul
        className={cn(
          'mx-auto grid max-w-[1320px] gap-x-4 gap-y-5 px-5 py-6 min-[390px]:grid-cols-2 sm:px-10 md:grid-cols-3',
          items.length === 5 ? 'xl:grid-cols-5' : 'xl:grid-cols-6',
        )}
      >
        {items.map(({ key, Icon, text }) => (
          <li
            key={key}
            className="flex min-w-0 items-center gap-3 text-[13px] font-medium leading-snug text-ink"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line text-teal">
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <span className="min-w-0">{text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
