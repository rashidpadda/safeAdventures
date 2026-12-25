import { setRequestLocale } from 'next-intl/server';
import { TradeLanding } from '@/components/trade-landing';
import { getSiteSettings } from '@/lib/site';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const settings = await getSiteSettings();
  return <TradeLanding hasWhatsApp={settings.contact.whatsapp.trim() !== ''} />;
}
