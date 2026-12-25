/**
 * Brings the money refunded for a payment up to `targetMinor`. Stripe is asked what it has already
 * sent back, so a lost answer is not paid twice. The key is new on every attempt: Stripe saves the
 * first answer under a key, failures included, so a fixed one could stay stuck.
 */
import { randomUUID } from 'crypto';
import Stripe from 'stripe';

const UNSENT = ['failed', 'canceled'];

export async function refundUpTo(secretKey: string, paymentIntent: string, targetMinor: number) {
  const stripe = new Stripe(secretKey);
  const { data } = await stripe.refunds.list({ payment_intent: paymentIntent, limit: 100 });
  const sentMinor = data
    .filter((refund) => !UNSENT.includes(refund.status ?? ''))
    .reduce((sum, refund) => sum + refund.amount, 0);
  if (targetMinor <= sentMinor) return;
  await stripe.refunds.create(
    { payment_intent: paymentIntent, amount: targetMinor - sentMinor },
    { idempotencyKey: randomUUID() },
  );
}
