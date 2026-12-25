import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { paidMinorOf, PAYMENT_STATUSES } from '@safeadventures/shared';
import { isRefundSent, sendRefund } from '../../commerce/stripe-refunds';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import { storedValue } from '../platform/stored-value';
import { TransactionRunner } from '../platform/transaction-runner';
import {
  ABANDONED_AFTER_MS,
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

const isStale = (entry: PendingRefund) =>
  Date.now() - entry.updatedAt.getTime() >= ABANDONED_AFTER_MS;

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
   * What earlier attempts under these keys really returned. The caller must be the only one able
   * to use them, so anything still pending under them is abandoned, however young.
   */
  async returnedUnder(orderId: string, keyPrefix: string): Promise<number> {
    await this.settleAbandoned(orderId, (entry) => entry.idempotencyKey.startsWith(keyPrefix));
    return this.repository.succeededUnder(orderId, keyPrefix);
  }

  /** True when this call returned the money; false when an earlier one already had. */
  async refund(command: RefundCommand): Promise<boolean> {
    await this.settleAbandoned(
      command.orderId,
      (entry) => entry.idempotencyKey !== command.idempotencyKey && isStale(entry),
    );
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

  /**
   * Settles what a request that died left pending, from what the provider really did: sent is
   * recorded, unsent is failed. Otherwise it would hold its amount for ever.
   */
  private async settleAbandoned(
    orderId: string,
    isAbandoned: (entry: PendingRefund) => boolean,
  ): Promise<void> {
    const abandoned = (await this.repository.pendingOf(orderId)).filter(isAbandoned);
    if (abandoned.length === 0) return;
    const payments = await this.repository.paymentsOf(orderId);
    for (const entry of abandoned) {
      const payment = payments.find((row) => String(row._id) === entry.paymentId);
      if (payment) await this.settleOne(entry, payment);
    }
  }

  private async settleOne(entry: PendingRefund, payment: RefundablePayment): Promise<void> {
    const refundId = String(entry._id);
    const isStripe = payment.provider === 'stripe';
    // Without the payment reference the provider cannot be asked: the same key has to finish it.
    if (isStripe && !payment.providerRef.startsWith('pi_')) return;
    const isSent =
      isStripe &&
      (await isRefundSent(this.secretKey(), payment.providerRef, refundId).catch((error) => {
        throw new ProviderFailedError(error);
      }));
    if (isSent) {
      await this.record(entry, payment.providerRef, refundId);
      return;
    }
    await this.fail(refundId);
  }

  private async send(
    payment: RefundablePayment,
    providerRef: string,
    { orderId, paymentId, amountMinor }: RefundCommand,
    refundId: string,
  ): Promise<void> {
    // Test and pay-on-the-day payments never reached a provider.
    if (payment.provider !== 'stripe') return;
    try {
      if (!providerRef.startsWith('pi_')) {
        throw new Error(`Payment ${paymentId} has no Stripe payment reference`);
      }
      const pending = await this.repository.pendingOf(orderId);
      await sendRefund(this.secretKey(), {
        paymentIntent: providerRef,
        entryId: refundId,
        amountMinor,
        recordedMinor: await this.repository.returnedTo(paymentId),
        pendingIds: pending.map((entry) => String(entry._id)).filter((id) => id !== refundId),
      });
    } catch (error) {
      // The answer may be all that was lost. Unknown stays pending, to be settled later.
      const isSent = await isRefundSent(this.secretKey(), providerRef, refundId).catch(() => null);
      if (isSent) return;
      if (isSent === null) throw new ProviderUnconfirmedError(error);
      await this.fail(refundId);
      throw new ProviderFailedError(error);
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
