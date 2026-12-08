import { setRequestLocale } from 'next-intl/server';
import { OrderView } from '@/components/account-panels';

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; reference: string }>;
  searchParams: Promise<{ email?: string }>;
}) {
  const { locale, reference } = await params;
  const { email } = await searchParams;
  setRequestLocale(locale);
  return <OrderView reference={reference} email={email ?? ''} />;
}
