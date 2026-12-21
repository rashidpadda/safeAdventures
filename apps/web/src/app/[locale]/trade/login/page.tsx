import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { AuthForm } from '@/components/auth-form';
import { AuthShell } from '@/components/auth-shell';
import { TRADE_LOGIN_ENABLED } from '@/content/pages/trade';

/** Partner log in. Off until there is a partner portal (Q35): the route is then a 404. */
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  if (!TRADE_LOGIN_ENABLED) notFound();
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <AuthShell variant="trade">
      <AuthForm mode="login" variant="trade" />
    </AuthShell>
  );
}
