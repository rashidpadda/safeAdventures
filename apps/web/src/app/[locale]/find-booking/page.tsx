import { getTranslations, setRequestLocale } from 'next-intl/server';
import { FindBookingForm } from '@/components/account-panels';
import { FindBookingActions, FindBookingLost } from '@/components/find-booking-help';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('findBooking');
  return (
    <div className="mx-auto max-w-[1320px] px-5 pb-16 pt-8 sm:px-10 lg:pt-14">
      <p className="text-xs font-bold uppercase tracking-[0.1em] text-terracotta-deep rtl:tracking-normal">
        {t('kicker')}
      </p>
      <h1 className="mt-3 max-w-[760px] text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em] text-ink [text-wrap:balance] lg:text-[48px]">
        {t('h1')}
      </h1>
      <p className="mt-3.5 max-w-[620px] text-[15px] leading-relaxed text-ink-muted lg:text-lg">
        {t('lead')}
      </p>
      <div className="mt-8 grid gap-5 lg:grid-cols-2 lg:gap-8">
        <FindBookingForm />
        <div className="space-y-5">
          <FindBookingActions />
          <FindBookingLost />
        </div>
      </div>
    </div>
  );
}
