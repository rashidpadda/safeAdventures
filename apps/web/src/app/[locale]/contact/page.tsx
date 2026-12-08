import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { MessageForm } from '@/components/message-form';
import { WhatsAppLink } from '@/components/site-settings';
import { getSiteSettings, pick } from '@/lib/site';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, nav, settings] = await Promise.all([
    getTranslations('contact'),
    getTranslations('nav'),
    getSiteSettings(),
  ]);
  const { contact } = settings;
  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <h1 className="font-display text-5xl">{t('title')}</h1>
      <p className="mt-3 text-ink-muted">{t('lead')}</p>
      <ul className="mt-5 space-y-2 text-sm">
        <li className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-gold-dark" aria-hidden />
          {pick(contact.address, locale, t('address'))}
        </li>
        <li className="flex items-center gap-2">
          <Phone className="h-4 w-4 text-gold-dark" aria-hidden />
          <a href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`} dir="ltr">
            {contact.phone}
          </a>
        </li>
        <li className="flex items-center gap-2">
          <Mail className="h-4 w-4 text-gold-dark" aria-hidden />
          <a href={`mailto:${contact.email}`}>{contact.email}</a>
        </li>
        <li className="flex items-center gap-2">
          <MessageCircle className="h-4 w-4 text-gold-dark" aria-hidden />
          <WhatsAppLink>{nav('whatsapp')}</WhatsAppLink>
        </li>
      </ul>
      <MessageForm kind="contact" submitKey="send" />
    </div>
  );
}
