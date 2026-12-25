import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ContactAside } from '@/components/contact-aside';
import { ContactFaq } from '@/components/contact-faq';
import { ContactCards, ContactHero } from '@/components/contact-cards';
import { ContactForm } from '@/components/message-form';
import { getSiteSettings } from '@/lib/site';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, settings] = await Promise.all([getTranslations('contact'), getSiteSettings()]);
  const { contact } = settings;
  // The address shown comes from the settings only; without one the visit card is hidden.
  const address =
    (locale === 'ar' ? contact.address.ar : contact.address.en).trim() || contact.address.en.trim();
  return (
    <>
      <ContactHero />
      <ContactCards channels={{ phone: contact.phone, email: contact.email, address }} />
      <div className="mx-auto grid max-w-[1320px] gap-8 px-5 pb-14 pt-10 sm:px-10 lg:grid-cols-[7fr_5fr] lg:gap-10">
        <div>
          <h2 className="mb-4 text-2xl font-extrabold text-ink">{t('formTitle')}</h2>
          <ContactForm />
        </div>
        <ContactAside address={address} />
      </div>
      <ContactFaq />
    </>
  );
}
