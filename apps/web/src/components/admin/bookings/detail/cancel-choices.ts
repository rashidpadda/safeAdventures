/** What a cancellation may do with the money. Pure, and the API checks it all again. */
import {
  cancelActionFor,
  paidMinorOf,
  refundableMinorOf,
  type CancelAction,
  type OrderDetail,
  type Permission,
} from '@safeadventures/shared';

export type RefundChoice = 'full' | 'part' | 'none';

export interface CancelOptions {
  action: CancelAction;
  /** What the dialog has to say about the money. */
  money: 'unpaid' | 'nothingLeft' | 'keepOnly' | 'refund';
  refundableMinor: number;
  choices: RefundChoice[];
}

function moneyOf(order: OrderDetail, refundableMinor: number, mayRefund: boolean) {
  if (refundableMinor === 0) return paidMinorOf(order.payments) > 0 ? 'nothingLeft' : 'unpaid';
  return mayRefund ? 'refund' : 'keepOnly';
}

/**
 * Null when this person cannot cancel this booking. A refund is offered only when there is money
 * to return and this person may return it: the status alone does not say that money was taken.
 */
export function cancelOptionsFor(
  order: OrderDetail,
  permissions: readonly Permission[],
): CancelOptions | null {
  const byStatus = cancelActionFor(order.status);
  if (!byStatus || !permissions.includes('bookings.write')) return null;
  const refundableMinor = byStatus === 'cancel' ? 0 : refundableMinorOf(order);
  const money = moneyOf(order, refundableMinor, permissions.includes('refunds.issue'));
  const isRefund = money === 'refund';
  return {
    action: isRefund ? 'cancelAndRefund' : 'cancel',
    money,
    refundableMinor,
    choices: isRefund ? ['full', 'part', 'none'] : ['none'],
  };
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
