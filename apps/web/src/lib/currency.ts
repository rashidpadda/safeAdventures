import { isCurrency, type CurrencyCode } from '@safeadventures/shared';
import { cookies } from 'next/headers';

export async function currentCurrency(): Promise<CurrencyCode> {
  const value = (await cookies()).get('sa_currency')?.value ?? 'AED';
  return isCurrency(value) ? value : 'AED';
}
