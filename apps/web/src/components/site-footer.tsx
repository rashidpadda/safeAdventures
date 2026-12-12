'use client';

import { CURRENCIES, SOCIAL_NETWORKS, type CurrencyCode } from '@safeadventures/shared';
import {
  Banknote,
  CreditCard,
  Facebook,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Music2,
  Phone,
  Youtube,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname, useRouter } from '@/i18n/routing';
import { ADVENTURES, PACKAGES } from '@/content/desert';
import { useSiteSettings, whatsappHref } from './site-settings';
import { BrandLogo } from './brand-logo';

const SOCIAL_ICONS = { instagram: Instagram, facebook: Facebook, tiktok: Music2, youtube: Youtube };
const SOCIAL_NAMES = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  youtube: 'YouTube',
};

/** Fixed star positions so the server and client render the same sky. */
const STARS = Array.from({ length: 48 }, (_, i) => ({
  left: (i * 37.7) % 100,
  top: (i * 23.3) % 70,
  size: i % 5 === 0 ? 2.5 : 1.5,
  delay: (i % 9) * 0.45,
}));

export function SiteFooter({
  currency,
}: {
  categories?: { slug: string; name: { en: string; ar: string } }[];
  currency: CurrencyCode;
}) {
  const t = useTranslations('footer');
  const land = useTranslations('landing');
  const nav = useTranslations('nav');
  const legal = useTranslations('legal');
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const settings = useSiteSettings();
  const whatsapp = whatsappHref(settings);
  const address = locale === 'ar' ? settings.contact.address.ar : settings.contact.address.en;
  const socials = SOCIAL_NETWORKS.filter((key) => settings.social[key]);
  const adventureLinks = ADVENTURES.filter((item) => item.booking.kind === 'product').slice(0, 8);
  return (
    <footer className="relative isolate mt-0 overflow-hidden bg-dusk pb-16 text-white">
      {/* Night sky */}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#0a0a0a_0%,#0a0a0a_75%)]"
      />
      <div aria-hidden className="absolute inset-0 -z-10">
        {STARS.map((star, i) => (
          <span
            key={i}
            className="absolute rounded-full bg-surface motion-safe:animate-[twinkle_3s_ease-in-out_infinite]"
            style={{
              left: `${star.left}%`,
              top: `${star.top}%`,
              width: star.size,
              height: star.size,
              animationDelay: `${star.delay}s`,
            }}
          />
        ))}
      </div>
      {/* Dune silhouettes, drifting slowly */}
      <svg
        aria-hidden
        className="absolute inset-x-0 bottom-0 -z-10 h-40 w-[200%] motion-safe:animate-[camel-walk_90s_linear_infinite] [animation-direction:reverse]"
        viewBox="0 0 2880 200"
        preserveAspectRatio="none"
      >
        <path
          d="M0 120 C 240 60 420 70 720 120 S 1200 170 1440 110 S 1920 60 2160 120 S 2640 170 2880 110 V200 H0 Z"
          fill="#1c1c1c"
        />
        <path
          d="M0 160 C 300 120 520 130 760 160 S 1180 190 1440 150 S 1980 120 2200 160 S 2620 190 2880 150 V200 H0 Z"
          fill="#120a07"
        />
      </svg>

      <div className="mx-auto grid max-w-7xl gap-10 px-4 pb-24 pt-16 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <BrandLogo tagline={locale === 'ar' ? 'دبي، الإمارات' : 'Dubai, UAE'} />
          <p className="mt-4 font-display text-2xl uppercase tracking-wide text-sunset-gradient">
            {land('footer.tagline')}
          </p>
          <p className="mt-3 max-w-sm text-sm text-white/70">{t('blurb')}</p>
          {socials.length ? (
            <div className="mt-5">
              <p className="text-xs uppercase tracking-[0.2em] text-desert-gold">
                {land('footer.social')}
              </p>
              <ul className="mt-2 flex gap-2">
                {socials.map((key) => {
                  const Icon = SOCIAL_ICONS[key];
                  return (
                    <li key={key}>
                      <a
                        href={settings.social[key]}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={SOCIAL_NAMES[key]}
                        className="grid h-10 w-10 place-items-center rounded-full border border-desert-gold/40 transition hover:bg-desert-gold hover:text-dusk"
                      >
                        <Icon className="h-4 w-4" aria-hidden />
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </div>

        <nav aria-label={land('footer.adventures')}>
          <p className="mb-3 font-display text-lg uppercase tracking-wide text-desert-gold">
            {land('footer.adventures')}
          </p>
          <ul className="space-y-2 text-sm text-white/80">
            {adventureLinks.map((item) => (
              <li key={item.key}>
                <Link
                  className="transition hover:text-desert-gold"
                  href={`/desert-safaris/${item.booking.kind === 'product' ? item.booking.slug : ''}`}
                >
                  {land(`adventures.items.${item.key}.name`)}
                </Link>
              </li>
            ))}
            <li>
              <Link
                className="font-semibold text-desert-gold hover:underline"
                href="/desert-safaris"
              >
                {land('footer.allSafaris')}
              </Link>
            </li>
          </ul>
        </nav>

        <div className="grid gap-8">
          <nav aria-label={land('footer.packages')}>
            <p className="mb-3 font-display text-lg uppercase tracking-wide text-desert-gold">
              {land('footer.packages')}
            </p>
            <ul className="space-y-2 text-sm text-white/80">
              {PACKAGES.map((pkg) => (
                <li key={pkg.key}>
                  <Link
                    className="transition hover:text-desert-gold"
                    href={`/desert-safaris/${pkg.slug}`}
                  >
                    {land(`packages.items.${pkg.key}.name`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label={land('footer.quick')}>
            <p className="mb-3 font-display text-lg uppercase tracking-wide text-desert-gold">
              {land('footer.quick')}
            </p>
            <ul className="space-y-2 text-sm text-white/80">
              <li>
                <Link className="hover:text-desert-gold" href="/why-us/safety">
                  {nav('why')}
                </Link>
              </li>
              <li>
                <Link className="hover:text-desert-gold" href="/blog">
                  {nav('blog')}
                </Link>
              </li>
              <li>
                <Link className="hover:text-desert-gold" href="/find-booking">
                  {nav('findBooking')}
                </Link>
              </li>
              <li>
                <Link className="hover:text-desert-gold" href="/trade">
                  {nav('trade')}
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        <div>
          <p className="mb-3 font-display text-lg uppercase tracking-wide text-desert-gold">
            {land('footer.contact')}
          </p>
          <ul className="space-y-3 text-sm text-white/80">
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-desert-gold" aria-hidden />
              {address}
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-desert-gold" aria-hidden />
              <a
                href={`tel:${settings.contact.phone.replace(/[^\d+]/g, '')}`}
                dir="ltr"
                className="hover:text-desert-gold"
              >
                {settings.contact.phone}
              </a>
            </li>
            <li className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-desert-gold" aria-hidden />
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-desert-gold"
              >
                {nav('whatsapp')}
              </a>
            </li>
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-desert-gold" aria-hidden />
              <a href={`mailto:${settings.contact.email}`} className="hover:text-desert-gold">
                {settings.contact.email}
              </a>
            </li>
          </ul>
          <p className="mt-6 text-xs uppercase tracking-[0.2em] text-desert-gold">
            {land('footer.payments')}
          </p>
          <ul className="mt-2 flex flex-wrap gap-2 text-xs">
            <li className="glass inline-flex items-center gap-1.5 rounded-full px-3 py-1.5">
              <CreditCard className="h-3.5 w-3.5" aria-hidden />
              {land('footer.card')}
            </li>
            <li className="glass inline-flex items-center gap-1.5 rounded-full px-3 py-1.5">
              <Banknote className="h-3.5 w-3.5" aria-hidden />
              {land('footer.cash')}
            </li>
          </ul>
          <div className="mt-6 flex flex-wrap items-center gap-3 text-sm">
            <label className="sr-only" htmlFor="footer-currency">
              {nav('currency')}
            </label>
            <select
              id="footer-currency"
              className="h-9 rounded-full border border-white/20 bg-transparent px-3 [&>option]:text-ink"
              value={currency}
              onChange={(event) => {
                document.cookie = `sa_currency=${event.target.value};path=/;max-age=31536000;samesite=lax`;
                router.refresh();
              }}
            >
              {CURRENCIES.map((code) => (
                <option key={code}>{code}</option>
              ))}
            </select>
            <Link
              href={pathname}
              locale={locale === 'ar' ? 'en' : 'ar'}
              className="rounded-full border border-white/20 px-3 py-1.5 hover:border-desert-gold"
            >
              {locale === 'ar' ? nav('english') : nav('arabic')}
            </Link>
          </div>
        </div>
      </div>

      <div className="relative mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 border-t border-white/10 px-4 py-5 text-xs text-white/60">
        <p>{t('rights', { year: new Date().getFullYear() })}</p>
        <ul className="flex flex-wrap gap-4">
          {(['terms', 'privacy', 'cookies', 'cancellation', 'guidelines'] as const).map((slug) => (
            <li key={slug}>
              <Link href={`/legal/${slug}`} className="hover:text-desert-gold">
                {legal(`${slug}Title`)}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <WalkingCamel />
    </footer>
  );
}

/** A small camel silhouette that walks along the bottom edge. */
function WalkingCamel() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute bottom-1 left-0 motion-safe:animate-[camel-walk_40s_linear_infinite] motion-reduce:hidden"
    >
      <svg
        width="54"
        height="40"
        viewBox="0 0 64 48"
        className="motion-safe:animate-[camel-bob_0.8s_ease-in-out_infinite]"
      >
        <g fill="#e9cf7a" opacity="0.85">
          <ellipse cx="30" cy="24" rx="16" ry="8" />
          <ellipse cx="27" cy="16" rx="8" ry="7" />
          <path d="M43 22 L49 7 L54 7 L48 25 Z" />
          <ellipse cx="55" cy="8" rx="5.5" ry="3" />
          <rect
            x="16"
            y="28"
            width="2.6"
            height="18"
            rx="1.2"
            className="origin-top motion-safe:animate-[leg-a_0.8s_ease-in-out_infinite]"
          />
          <rect
            x="21"
            y="28"
            width="2.6"
            height="18"
            rx="1.2"
            className="origin-top motion-safe:animate-[leg-b_0.8s_ease-in-out_infinite]"
          />
          <rect
            x="37"
            y="28"
            width="2.6"
            height="18"
            rx="1.2"
            className="origin-top motion-safe:animate-[leg-b_0.8s_ease-in-out_infinite]"
          />
          <rect
            x="42"
            y="28"
            width="2.6"
            height="18"
            rx="1.2"
            className="origin-top motion-safe:animate-[leg-a_0.8s_ease-in-out_infinite]"
          />
          <path d="M14 22 Q9 26 11 33" stroke="#e9cf7a" strokeWidth="1.6" fill="none" />
        </g>
      </svg>
    </div>
  );
}
