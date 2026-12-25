import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { paidMinorOf, PAYMENT_STATUSES } from '@safeadventures/shared';
import { refundUpTo } from '../../commerce/stripe-refunds';
import { AuditWriter } from '../platform/audit.writer';
import { DomainError } from '../platform/domain-error';
import { storedValue } from '../platform/stored-value';
import { TransactionRunner } from '../platform/transaction-runner';
import { RefundRepository, type RefundablePayment, type Reservation } from './refund.repository';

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
  constructor(override readonly cause: unknown) {
    super(409, 'PROVIDER_FAILED');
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

  /** Whether the refund asked for under this key has already been made. */
  hasReturned(idempotencyKey: string): Promise<boolean> {
    return this.repository.hasSucceeded(idempotencyKey);
  }

  /** True when this call returned the money; false when an earlier one already had. */
  async refund(command: RefundCommand): Promise<boolean> {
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

  private async send(
    payment: RefundablePayment,
    providerRef: string,
    { paymentId, amountMinor }: RefundCommand,
    refundId: string,
  ): Promise<void> {
    // Test and pay-on-the-day payments never reached a provider.
    if (payment.provider !== 'stripe') return;
    try {
      if (!providerRef.startsWith('pi_')) {
        throw new Error(`Payment ${paymentId} has no Stripe payment reference`);
      }
      const total = (await this.repository.returnedTo(paymentId)) + amountMinor;
      await refundUpTo(this.config.get<string>('STRIPE_SECRET_KEY') ?? '', providerRef, total);
    } catch (error) {
      await this.transactions.run((session) => this.repository.settle(refundId, 'failed', session));
      throw new ProviderFailedError(error);
    }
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
