/** What a cancellation may do with the money. Pure, and the API checks it all again. */
import {
  cancelActionFor,
  refundableMinorOf,
  type CancelAction,
  type OrderDetail,
  type Permission,
} from '@safeadventures/shared';

export type RefundChoice = 'full' | 'part' | 'none';

export interface CancelOptions {
  action: CancelAction;
  refundableMinor: number;
  choices: RefundChoice[];
}

/** Null when this person cannot cancel this booking. */
export function cancelOptionsFor(
  order: OrderDetail,
  permissions: readonly Permission[],
): CancelOptions | null {
  const action = cancelActionFor(order.status);
  if (!action || !permissions.includes('bookings.write')) return null;
  const refundableMinor = action === 'cancel' ? 0 : refundableMinorOf(order);
  const mayRefund = refundableMinor > 0 && permissions.includes('refunds.issue');
  return { action, refundableMinor, choices: mayRefund ? ['full', 'part', 'none'] : ['none'] };
}

/** "64.5" becomes 6450. Read as text, so no floating point is involved. */
export function parseAmountMinor(text: string): number | null {
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

/** Null while a partial amount is missing, zero or more than can be returned. */
export function refundMinorFor(
  choice: RefundChoice,
  amountText: string,
  refundableMinor: number,
): number | null {
  if (choice === 'full') return refundableMinor;
  if (choice === 'none') return 0;
  const amount = parseAmountMinor(amountText);
  return amount !== null && amount > 0 && amount <= refundableMinor ? amount : null;
}
