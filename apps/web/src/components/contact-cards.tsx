import { ArrowRight, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { WhatsAppLink } from './site-settings';
import { Button } from './ui/button';

export interface ContactChannels {
  phone: string;
  email: string;
  /** Address text to show, or empty when none is configured (the visit card is then hidden). */
  address: string;
}

/** `tel:` target: digits and a leading plus only. */
const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
export const directionsHref = (address: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

/** An address may break at the "@" before it breaks anywhere else. */
function breakableEmail(email: string) {
  const at = email.indexOf('@');
  return at < 0 ? (
    email
  ) : (
    <>
      {email.slice(0, at)}
      <wbr />
      {email.slice(at)}
    </>
  );
}

/** Peach band: breadcrumb, kicker, H1 and lead. The reply-time card only appears with real data. */
export function ContactHero() {
  const t = useTranslations('contact.hero');
  return (
    <section className="border-b border-line bg-peach/60">
      <div className="mx-auto max-w-[1320px] px-5 pb-10 pt-5 sm:px-10 lg:pb-14 lg:pt-8">
        <nav aria-label={t('breadcrumb')}>
          <ol className="flex gap-2 text-[12.5px] font-medium text-ink-muted lg:text-[13px]">
            <li>
              <Link href="/" className="inline-flex min-h-11 min-w-11 items-center hover:underline">
                {t('home')}
              </Link>
            </li>
            <li aria-hidden className="inline-flex items-center rtl:-scale-x-100">
              /
            </li>
            <li aria-current="page" className="inline-flex items-center text-ink">
              {t('title')}
            </li>
          </ol>
        </nav>
        <p className="mt-3 text-xs font-bold uppercase tracking-[0.1em] text-terracotta-deep rtl:tracking-normal">
          {t('kicker')}
        </p>
        <h1 className="mt-3 max-w-[760px] text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink [text-wrap:balance] lg:text-[52px] lg:leading-[1.06]">
          {t('h1')}
        </h1>
        <p className="mt-3.5 max-w-[620px] text-[15px] leading-relaxed text-ink-muted lg:text-lg lg:leading-[1.65]">
          <span className="lg:hidden">{t('leadShort')}</span>
          <span className="hidden lg:inline">{t('lead')}</span>
        </p>
      </div>
    </section>
  );
}

/**
 * Four cards from `md` (WhatsApp, Call, Email, Visit); on phones one large WhatsApp button and
 * compact rows. Every value comes from the site settings; nothing about reply times or hours is
 * claimed here.
 */
export function ContactCards({ channels }: { channels: ContactChannels }) {
  const t = useTranslations('contact.cards');
  const tile = 'grid h-12 w-12 place-items-center rounded-2xl';
  const card = 'flex flex-col rounded-3xl bg-surface p-6 shadow-card ring-1 ring-line';
  const value = 'mt-1 break-words text-[15px] font-semibold text-ink';
  return (
    <section aria-label={t('label')} className="mx-auto max-w-[1320px] px-5 pt-8 sm:px-10 lg:pt-10">
      {/* From md: four cards */}
      <ul className="hidden gap-4 md:grid md:grid-cols-2 xl:grid-cols-4">
        <li className={card}>
          <span className={`${tile} bg-whatsapp/20 text-whatsapp-ink`}>
            <MessageCircle className="h-6 w-6" aria-hidden />
          </span>
          <h2 className="mt-4 text-lg font-extrabold text-ink">{t('whatsapp')}</h2>
          <p className="mt-1 text-sm text-ink-muted">{t('whatsappText')}</p>
          <Button asChild variant="whatsapp" className="mt-auto h-12 w-full">
            <WhatsAppLink>{t('whatsappCta')}</WhatsAppLink>
          </Button>
        </li>
        <li className={card}>
          <span className={`${tile} bg-peach text-terracotta-deep`}>
            <Phone className="h-6 w-6" aria-hidden />
          </span>
          <h2 className="mt-4 text-lg font-extrabold text-ink">{t('call')}</h2>
          <p className={value} dir="ltr">
            <span className="block text-start">{channels.phone}</span>
          </p>
          <Button
            asChild
            variant="ghost"
            className="mt-auto h-12 w-full bg-stone text-ink hover:bg-line"
          >
            <a href={telHref(channels.phone)}>{t('callCta')}</a>
          </Button>
        </li>
        <li className={card}>
          <span className={`${tile} bg-peach text-terracotta-deep`}>
            <Mail className="h-6 w-6" aria-hidden />
          </span>
          <h2 className="mt-4 text-lg font-extrabold text-ink">{t('email')}</h2>
          <p className={value}>{breakableEmail(channels.email)}</p>
          <Button
            asChild
            variant="ghost"
            className="mt-auto h-12 w-full bg-stone text-ink hover:bg-line"
          >
            <a href={`mailto:${channels.email}`}>{t('emailCta')}</a>
          </Button>
        </li>
        {channels.address ? (
          <li className={card}>
            <span className={`${tile} bg-peach text-terracotta-deep`}>
              <MapPin className="h-6 w-6" aria-hidden />
            </span>
            <h2 className="mt-4 text-lg font-extrabold text-ink">{t('visit')}</h2>
            <p className={value}>{channels.address}</p>
            <Button
              asChild
              variant="ghost"
              className="mt-auto h-12 w-full bg-stone text-ink hover:bg-line"
            >
              <a href={directionsHref(channels.address)} target="_blank" rel="noopener noreferrer">
                {t('visitCta')}
              </a>
            </Button>
          </li>
        ) : null}
      </ul>

      {/* Phones: one large WhatsApp button and compact rows */}
      <div className="md:hidden">
        <Button asChild variant="whatsapp" className="h-14 w-full text-base">
          <WhatsAppLink>
            <MessageCircle className="h-5 w-5" aria-hidden />
            {t('whatsappCta')}
          </WhatsAppLink>
        </Button>
        <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2.5">
          {[
            {
              key: 'call',
              icon: Phone,
              href: telHref(channels.phone),
              text: channels.phone,
              ltr: true,
            },
            {
              key: 'email',
              icon: Mail,
              href: `mailto:${channels.email}`,
              text: breakableEmail(channels.email),
              ltr: false,
            },
            ...(channels.address
              ? [
                  {
                    key: 'visit',
                    icon: MapPin,
                    href: directionsHref(channels.address),
                    text: channels.address,
                    ltr: false,
                  },
                ]
              : []),
          ].map(({ key, icon: Icon, href, text, ltr }) => (
            <li key={key}>
              <a
                href={href}
                {...(key === 'visit' ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className="flex min-h-14 items-center gap-3.5 rounded-2xl bg-surface px-4 py-2 shadow-card ring-1 ring-line"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-peach text-terracotta-deep">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-bold text-ink-muted">{t(key)}</span>
                  <span
                    className="block break-words text-[15px] font-semibold text-ink"
                    dir={ltr ? 'ltr' : undefined}
                  >
                    {text}
                  </span>
                </span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-ink-muted rtl:-scale-x-100"
                  aria-hidden
                />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
