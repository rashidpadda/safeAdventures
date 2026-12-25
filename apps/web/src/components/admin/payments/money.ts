import { formatMoney } from '@safeadventures/shared';

export const money = (amountMinor: number) => formatMoney(amountMinor, 'AED', 'en');
