import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { paidMinorOf, PAYMENT_STATUSES } from '@safeadventures/shared';
import { isRefundSent, sendRefund, SendNotAllowedError } from '../../commerce/stripe-refunds';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import { storedValue } from '../platform/stored-value';
import { TransactionRunner } from '../platform/transaction-runner';
import {
  RefundRepository,
  type PendingRefund,
  type RefundablePayment,
  type Reservation,
} from './refund.repository';

export interface RefundCommand {
  orderId: string;
  paymentId: string;
  amountMinor: number;
  /** The same key twice moves money once. */
  idempotencyKey: string;
  reason: string;
  /** The staff member, the guest's id, or "system". */
  actorId: string;
  /** The provider's payment reference, when the caller knows it before it is stored. */
  providerRef?: string;
  /** When the caller took the order's money claim: nothing is sent without it. */
  claimedAt: Date;
}

/** No send starts later than this into a claim, so it is over before the claim can be taken. */
const SEND_WINDOW_MS = 2 * 60_000;

/** Longer than a call to Stripe may take: until then "not listed" does not mean "not sent". */
const SETTLE_DELAY_MS = 2 * 60_000;

/** Stripe answered and did nothing. A conflict (409) may be the same request still running. */
function isCleanRefusal(error: unknown): boolean {
  const status = (error as { statusCode?: number }).statusCode;
  return status !== undefined && status >= 400 && status < 500 && status !== 409;
}

/** The provider did not send the money. Nothing was recorded as returned. */
export class ProviderFailedError extends DomainError {
  constructor(
    override readonly cause: unknown,
    status = 409,
    code = 'PROVIDER_FAILED',
  ) {
    super(status, code);
  }
}

/** The provider cannot say whether it sent the money, so no caller may say nothing changed. */
export class ProviderUnconfirmedError extends ProviderFailedError {
  constructor(cause: unknown) {
    super(cause, 502, 'PROVIDER_UNCONFIRMED');
  }
}

const REFUSALS: Record<Exclude<Reservation['kind'], 'reserved' | 'already_succeeded'>, string> = {
  in_progress: 'REFUND_IN_PROGRESS',
  key_reused: 'IDEMPOTENCY_KEY_REUSED',
  over_cap: 'OVER_REFUNDABLE',
};

/** Money taken for the order, counting the payment being returned even if not yet recorded. */
function takenMinor(payments: RefundablePayment[], target: RefundablePayment): number {
  const others = payments
    .filter((payment) => String(payment._id) !== String(target._id))
    .map((payment) => ({
      amountMinor: payment.amountMinor,
      status: storedValue(PAYMENT_STATUSES, payment.status, 'payment status'),
    }));
  return paidMinorOf(others) + target.amountMinor;
}

/**
 * Every refund goes through here (plan, section 5): reserve in the ledger, send the money outside
 * any transaction, then record it, the order, the payment and the audit entry together.
 */
@Injectable()
export class RefundService {
  constructor(
    private readonly repository: RefundRepository,
    private readonly transactions: TransactionRunner,
    private readonly audit: AuditWriter,
    private readonly config: ConfigService,
  ) {}

  /**
   * What earlier attempts under these keys really returned. The caller holds the money claim, so
   * whatever is still pending has to be settled, not waited for.
   */
  async returnedUnder(orderId: string, keyPrefix: string): Promise<number> {
    await this.reconcile(orderId);
    return this.repository.succeededUnder(orderId, keyPrefix);
  }

  /**
   * Settles everything the order has pending from what the provider really did: sent is recorded,
   * unsent is failed. Answers with the keys of what was found sent. When the provider cannot be
   * asked, nothing may go out (PROVIDER_UNCONFIRMED). Only for the holder of the money claim.
   */
  async reconcile(orderId: string, known?: RefundCommand): Promise<string[]> {
    const pending = await this.repository.pendingOf(orderId);
    if (pending.length === 0) return [];
    const payments = await this.repository.paymentsOf(orderId);
    const found: string[] = [];
    for (const entry of pending) {
      const payment = payments.find((row) => String(row._id) === entry.paymentId);
      const isKnown = known?.paymentId === entry.paymentId && known.providerRef;
      const providerRef = isKnown ? known.providerRef! : (payment?.providerRef ?? '');
      if (payment && (await this.settleOne(entry, payment.provider, providerRef))) {
        found.push(entry.idempotencyKey);
      }
    }
    return found;
  }

  /** True when this call returned or recorded the money; false when an earlier one already had. */
  async refund(command: RefundCommand): Promise<boolean> {
    const found = await this.reconcile(command.orderId, command);
    if (found.includes(command.idempotencyKey)) return true;
    const payments = await this.repository.paymentsOf(command.orderId);
    const payment = payments.find((row) => String(row._id) === command.paymentId);
    if (!payment) throw new DomainError(404, 'NOT_FOUND');
    const reservation = await this.repository.reserve({
      ...command,
      paidMinor: takenMinor(payments, payment),
    });
    if (reservation.kind === 'already_succeeded') return false;
    if (reservation.kind !== 'reserved') throw new DomainError(409, REFUSALS[reservation.kind]);
    const providerRef = command.providerRef ?? payment.providerRef;
    await this.send(payment, providerRef, command, reservation.refundId);
    return this.record(command, providerRef, reservation.refundId);
  }

  private async settleOne(
    entry: PendingRefund,
    provider: string,
    providerRef: string,
  ): Promise<boolean> {
    const refundId = String(entry._id);
    const isStripe = provider === 'stripe';
    // Without the payment reference the provider cannot be asked: the same key has to finish it.
    if (isStripe && !providerRef.startsWith('pi_')) {
      throw new ProviderUnconfirmedError(new Error(`No payment reference for refund ${refundId}`));
    }
    const isSent =
      isStripe &&
      (await isRefundSent(this.secretKey(), providerRef, refundId).catch((error) => {
        throw new ProviderUnconfirmedError(error);
      }));
    if (!isSent) {
      if (isStripe && Date.now() - entry.updatedAt.getTime() < SETTLE_DELAY_MS) {
        throw new ProviderUnconfirmedError(new Error(`Refund ${refundId} may still arrive`));
      }
      await this.fail(refundId);
      return false;
    }
    // Recorded under the caller's claim; `claimedAt` plays no part in it.
    await this.record({ ...entry, claimedAt: new Date(0) }, providerRef, refundId);
    return true;
  }

  private async send(
    payment: RefundablePayment,
    providerRef: string,
    { orderId, paymentId, amountMinor, claimedAt }: RefundCommand,
    refundId: string,
  ): Promise<void> {
    // Test and pay-on-the-day payments never reached a provider.
    if (payment.provider !== 'stripe') return;
    if (!providerRef.startsWith('pi_')) {
      await this.fail(refundId);
      const missing = new Error(`Payment ${paymentId} has no Stripe payment reference`);
      throw new ProviderFailedError(missing);
    }
    let isAsked = false;
    const mayStart = async () => {
      isAsked =
        Date.now() - claimedAt.getTime() < SEND_WINDOW_MS &&
        (await this.repository.holdsClaim(orderId, claimedAt));
      // The settle delay counts from the moment the money is asked to move.
      if (isAsked) await this.repository.markSending(refundId);
      return isAsked;
    };
    try {
      const pending = await this.repository.pendingOf(orderId);
      await sendRefund(this.secretKey(), {
        paymentIntent: providerRef,
        entryId: refundId,
        amountMinor,
        recordedMinor: await this.repository.returnedTo(paymentId),
        pendingIds: pending.map((entry) => String(entry._id)).filter((id) => id !== refundId),
        mayStart,
      });
    } catch (error) {
      if (error instanceof SendNotAllowedError) {
        await this.fail(refundId);
        throw new DomainError(409, 'CANCEL_IN_PROGRESS');
      }
      // Stopped before Stripe was asked to send: certainly nothing went.
      if (!isAsked) {
        await this.fail(refundId);
        throw new ProviderUnconfirmedError(error);
      }
      if (isCleanRefusal(error)) {
        await this.fail(refundId);
        throw new ProviderFailedError(error);
      }
      // The answer may be all that was lost. Unknown stays pending, to be settled later.
      const isSent = await isRefundSent(this.secretKey(), providerRef, refundId).catch(() => false);
      if (!isSent) throw new ProviderUnconfirmedError(error);
    }
  }

  private secretKey(): string {
    return this.config.get<string>('STRIPE_SECRET_KEY') ?? '';
  }

  private async fail(refundId: string): Promise<void> {
    await this.transactions.run((session) => this.repository.settle(refundId, 'failed', session));
  }

  private record(command: RefundCommand, providerRef: string, refundId: string): Promise<boolean> {
    const { orderId, amountMinor, reason, actorId } = command;
    return this.transactions.run(async (session) => {
      // Another request took this entry over and has already recorded it.
      if (!(await this.repository.settle(refundId, 'succeeded', session))) return false;
      await this.repository.recordReturn(command, providerRef, session);
      await this.audit.record(
        {
          actorId,
          action: 'order.refund',
          entity: 'order',
          entityId: orderId,
          details: { amountMinor, reason },
        },
        session,
      );
      return true;
    });
  }
}
