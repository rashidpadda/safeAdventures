/** What the refund boxes would send, and the key that makes a repeat harmless. Pure. */
import { aedToMinor } from '../tours/draft/money-text.ts';

export interface RefundBoxes {
  amount: string;
  reason: string;
}
export interface Refund {
  amountMinor: number;
  reason: string;
}
export type RefundErrors = Partial<Record<keyof RefundBoxes, true>>;

export function refundOf({ amount, reason }: RefundBoxes, refundableMinor: number) {
  const amountMinor = aedToMinor(amount);
  const errors: RefundErrors = {};
  if (amountMinor === null || amountMinor <= 0 || amountMinor > refundableMinor) {
    errors.amount = true;
  }
  if (!reason.trim()) errors.reason = true;
  const isFine = amountMinor !== null && Object.keys(errors).length === 0;
  return { refund: isFine ? { amountMinor, reason: reason.trim() } : null, errors };
}

/** A refund as it was asked, with what was left to refund then. */
export type KeyedRefund = Refund & { refundableMinor: number };
export type RefundKeys = Map<string, KeyedRefund & { key: string }>;

/**
 * The key of this refund of this booking. An identical retry reuses it, so it cannot pay twice.
 * A changed amount or reason, or less left to refund than before, is a different refund.
 */
export function keyFor(
  keys: RefundKeys,
  orderId: string,
  refund: KeyedRefund,
  make: () => string = () => crypto.randomUUID(),
): string {
  const last = keys.get(orderId);
  const isSame =
    last?.amountMinor === refund.amountMinor &&
    last.reason === refund.reason &&
    last.refundableMinor === refund.refundableMinor;
  if (last && isSame) {
    return last.key;
  }
  const key = make();
  keys.set(orderId, { ...refund, key });
  return key;
}

type Left = { refundableMinor: number; refundedMinor: number; pendingRefundMinor: number };

/**
 * What a fresh read says about a refund that got no answer. While any is unconfirmed, nothing may
 * be said about it not being recorded or about trying again; `none` needs every figure unchanged.
 */
export function reloadedOutcome(
  shown: Left,
  fresh: Left,
): 'pending' | 'recorded' | 'changed' | 'none' {
  if (fresh.pendingRefundMinor > 0) return 'pending';
  if (fresh.refundedMinor > shown.refundedMinor) return 'recorded';
  const isSame =
    fresh.pendingRefundMinor === shown.pendingRefundMinor &&
    fresh.refundableMinor === shown.refundableMinor;
  return isSame ? 'none' : 'changed';
}
