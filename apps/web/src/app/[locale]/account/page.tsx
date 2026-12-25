import { setRequestLocale } from 'next-intl/server';
import { AccountView } from '@/components/account-view';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <AccountView />;
}
