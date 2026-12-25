import { Heart, Ticket } from 'lucide-react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { photoSrc } from '@/lib/media';

/** Library photo behind the dark panel. */
const PANEL_PHOTO = 'safari-guests';

/**
 * Page shell of /login, /register, /forgot and /reset. From `lg`: one large rounded card, dark
 * panel with benefits on the start side and the form on the end side. Phones: no panel and no card,
 * the form sits directly on the page. "Saved travellers" is left out until Q29 is decided.
 */
export function AuthShell({
  children,
  variant,
}: {
  children: ReactNode;
  /** `trade`: the partner log-in panel, with one neutral line instead of the benefit rows. */
  variant?: 'trade';
}) {
  const t = useTranslations('authShell');
  const trade = variant === 'trade';
  const benefits = trade
    ? []
    : [
        { icon: Ticket, text: t('bookings') },
        { icon: Heart, text: t('wishlist') },
      ];
  return (
    <div className="mx-auto max-w-[1352px] px-5 pb-16 pt-6 sm:px-10 lg:py-12">
      <div className="lg:grid lg:min-h-[640px] lg:grid-cols-2 lg:overflow-hidden lg:rounded-[40px] lg:bg-surface lg:shadow-card lg:ring-1 lg:ring-line">
        <aside className="relative hidden overflow-hidden bg-ink text-surface lg:block">
          <Image
            src={photoSrc(PANEL_PHOTO)}
            alt=""
            fill
            sizes="660px"
            className="object-cover opacity-35"
          />
          <div className="relative flex h-full flex-col justify-end gap-8 p-14">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.1em] text-peach rtl:tracking-normal">
                {trade ? t('tradeKicker') : t('kicker')}
              </p>
              <p className="mt-3 max-w-[440px] text-[40px] font-extrabold leading-[1.08] tracking-[-0.03em] [text-wrap:balance]">
                {trade ? t('tradeHeadline') : t('headline')}
              </p>
            </div>
            {trade ? (
              <p className="text-base font-semibold text-surface/85">{t('tradeLine')}</p>
            ) : null}
            <ul className="grid gap-4">
              {benefits.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface/15">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="text-base font-semibold">{text}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
        <div className="mx-auto w-full max-w-[480px] lg:flex lg:max-w-none lg:items-center lg:justify-center lg:p-14">
          <div className="w-full lg:max-w-[440px]">{children}</div>
        </div>
      </div>
    </div>
  );
}
