import { setRequestLocale } from 'next-intl/server';
import { AuthForm } from '@/components/account-panels';
import { AuthShell } from '@/components/auth-shell';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <AuthShell>
      <AuthForm mode="register" />
    </AuthShell>
  );
}
