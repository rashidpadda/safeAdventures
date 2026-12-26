/**
 * Every refund Stripe is asked for carries the id of its ledger entry, so "was this one sent?" has
 * an exact answer. The request key is new on every attempt: Stripe saves the first answer under a
 * key, failures included, so a fixed one could stay stuck.
 */
import { randomUUID } from 'crypto';
import Stripe from 'stripe';

const UNSENT = ['failed', 'canceled'];
/** Bounded and never retried behind our back: a send has to be over before its claim can lapse. */
const LIMITS = { timeout: 20_000, maxNetworkRetries: 0 } as const;

const client = (secretKey: string) => new Stripe(secretKey, LIMITS);

/** The request lost its right to send between deciding to and doing it. */
export class SendNotAllowedError extends Error {}

export interface OutgoingRefund {
  paymentIntent: string;
  /** The ledger entry this money belongs to. */
  entryId: string;
  amountMinor: number;
  /** What the ledger already records as returned to this payment. */
  recordedMinor: number;
  /** Other entries of this payment still being sent: their money is theirs. */
  pendingIds: string[];
  /** Asked last, just before the money moves. */
  mayStart: () => Promise<boolean>;
}

async function sentRefunds(stripe: Stripe, paymentIntent: string) {
  const page = await stripe.refunds.list({ payment_intent: paymentIntent, limit: 100 });
  // A partial list would read as "not sent".
  if (page.has_more) throw new Error(`Too many refunds to check on ${paymentIntent}`);
  const { data } = page;
  return data.filter((refund) => !UNSENT.includes(refund.status ?? ''));
}

export async function isRefundSent(secretKey: string, paymentIntent: string, entryId: string) {
  // Nothing can have been sent against a reference that is not a payment.
  if (!paymentIntent.startsWith('pi_')) return false;
  const sent = await sentRefunds(client(secretKey), paymentIntent);
  return sent.some((refund) => refund.metadata?.ledgerId === entryId);
}

export async function sendRefund(secretKey: string, outgoing: OutgoingRefund) {
  const { paymentIntent, entryId, amountMinor, recordedMinor, pendingIds, mayStart } = outgoing;
  const stripe = client(secretKey);
  const sent = await sentRefunds(stripe, paymentIntent);
  if (sent.some((refund) => refund.metadata?.ledgerId === entryId)) return;
  const unclaimed = sent
    .filter((refund) => !pendingIds.includes(refund.metadata?.ledgerId ?? ''))
    .reduce((sum, refund) => sum + refund.amount, 0);
  // Money already sent that the ledger does not record, as from the Stripe dashboard, counts.
  const owedMinor = amountMinor - Math.max(0, unclaimed - recordedMinor);
  if (owedMinor <= 0) return;
  if (!(await mayStart())) throw new SendNotAllowedError();
  await stripe.refunds.create(
    { payment_intent: paymentIntent, amount: owedMinor, metadata: { ledgerId: entryId } },
    { idempotencyKey: randomUUID() },
  );
}
