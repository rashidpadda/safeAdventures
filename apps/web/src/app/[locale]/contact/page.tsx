import { getTranslations, setRequestLocale } from 'next-intl/server';
import { MessageForm } from '@/components/message-form';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('contact');
  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <h1 className="font-display text-5xl">{t('title')}</h1>
      <p className="mt-3 text-ink-muted">{t('lead')}</p>
      <p className="mt-4 text-sm">{t('address')}</p>
      <MessageForm kind="contact" submitKey="send" />
    </div>
  );
}
