import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ContactCards, ContactHero } from '@/components/contact-cards';
import { MessageForm } from '@/components/message-form';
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
      <div className="mx-auto max-w-[1320px] px-5 pb-16 pt-10 sm:px-10">
        <h2 className="text-2xl font-extrabold text-ink">{t('formTitle')}</h2>
        <MessageForm kind="contact" submitKey="send" />
      </div>
    </>
  );
}
