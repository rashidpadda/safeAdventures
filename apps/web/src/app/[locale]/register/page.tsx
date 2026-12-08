import { setRequestLocale } from 'next-intl/server';
import { AuthForm } from '@/components/account-panels';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <AuthForm mode="register" />;
}
