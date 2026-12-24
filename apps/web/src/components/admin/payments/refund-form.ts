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

export type RefundKeys = Map<string, Refund & { key: string }>;

/**
 * The key of this refund of this booking. An identical retry reuses it, so it cannot pay twice;
 * a changed amount or reason is a different refund and gets a new one.
 */
export function keyFor(
  keys: RefundKeys,
  orderId: string,
  refund: Refund,
  make: () => string = () => crypto.randomUUID(),
): string {
  const last = keys.get(orderId);
  if (last && last.amountMinor === refund.amountMinor && last.reason === refund.reason) {
    return last.key;
  }
  const key = make();
  keys.set(orderId, { ...refund, key });
  return key;
}
