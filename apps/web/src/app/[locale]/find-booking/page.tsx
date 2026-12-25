import { getTranslations, setRequestLocale } from 'next-intl/server';
import { FindBookingForm } from '@/components/account-panels';
import { FindBookingActions, FindBookingLost } from '@/components/find-booking-help';
import { Link } from '@/i18n/routing';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('findBooking');
  return (
    <section className="border-b border-line bg-peach/60">
      <div className="mx-auto max-w-[1320px] px-5 pb-14 pt-6 sm:px-10 lg:pb-20 lg:pt-10">
        <nav aria-label={t('breadcrumb')}>
          <ol className="flex gap-2 text-[12.5px] font-medium text-ink-muted lg:text-[13px]">
            <li>
              <Link href="/" className="inline-flex min-h-11 min-w-11 items-center hover:underline">
                {t('home')}
              </Link>
            </li>
            <li aria-hidden className="inline-flex items-center">
              /
            </li>
            <li aria-current="page" className="inline-flex items-center text-ink">
              {t('kicker')}
            </li>
          </ol>
        </nav>
        {/* Phones: title, form, what you can do, lost reference. Desktop: title and help on the start side, form and lost reference on the end side. */}
        <div className="mt-6 grid gap-5 lg:mt-8 lg:grid-cols-[minmax(0,1fr)_520px] lg:grid-rows-[auto_auto_1fr] lg:gap-x-[72px] lg:gap-y-5">
          <div className="lg:col-start-1 lg:row-start-1">
            <p className="text-xs font-bold uppercase tracking-[0.1em] text-terracotta-deep rtl:tracking-normal">
              {t('eyebrow')}
            </p>
            <h1 className="mt-3 text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink [text-wrap:balance] lg:text-[48px]">
              {t('h1')}
            </h1>
            <p className="mt-3.5 max-w-[520px] text-[15px] leading-relaxed text-ink-muted lg:text-lg">
              {t('lead')}
            </p>
          </div>
          <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <FindBookingForm />
          </div>
          <div className="lg:col-start-1 lg:row-start-2 lg:mt-5">
            <FindBookingActions />
          </div>
          <div className="lg:col-start-2 lg:row-start-3">
            <FindBookingLost />
          </div>
        </div>
      </div>
    </section>
  );
}
