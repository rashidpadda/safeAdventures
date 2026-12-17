import { BadgeCheck, CalendarCheck, Car, Lock, Receipt, Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { HOME_PLACEHOLDERS } from '@/content/home-placeholders';

/**
 * Reassurance strip under the hero: 2 columns on phones, 3 on tablets, 6 on desktop.
 * The rating line is an unconfirmed claim: it renders bracket tokens with `data-placeholder`.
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
      placeholder: true,
    },
    { key: 'licensed', Icon: BadgeCheck, text: t('licensed') },
    { key: 'pickup', Icon: Car, text: t('pickup') },
  ];
  return (
    <section aria-label={t('label')} className="border-y border-line bg-surface">
      <ul className="mx-auto grid max-w-[1320px] grid-cols-2 gap-x-4 gap-y-5 px-5 py-6 sm:px-10 md:grid-cols-3 xl:grid-cols-6">
        {items.map(({ key, Icon, text, placeholder }) => (
          <li
            key={key}
            className="flex min-w-0 items-center gap-3 text-[13px] font-medium leading-snug text-ink"
            {...(placeholder ? { 'data-placeholder': 'rating' } : {})}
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
