import { cancelKey, cancelKeys } from './cancel-keys';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  evaluateCancellation,
  PAYMENT_STATUSES,
  refundableMinorOf,
  type CancellationPolicy,
} from '@safeadventures/shared';
import { ClientSession, isValidObjectId, Model } from 'mongoose';
import { DomainError } from '../admin/platform/domain-error';
import { storedValue } from '../admin/platform/stored-value';
import { ProviderFailedError, RefundService } from '../admin/refunds/refund.service';
import { Order, Payment } from '../schemas';
import { presentOrder } from './order-presenter';
import { OPEN_STATUSES, OrderStateRepository, type SeatRequest } from './order-state.repository';

export interface StaffCancel {
  reason: string;
  /** What to return, 0 to keep the money. */
  refundMinor: number;
  actorId: string;
}

export interface CancelOutcome {
  status: 'cancelled' | 'refunded';
  refundMinor: number;
}

/** Writes that must succeed or fail with the cancel: the audit entry. */
export type RecordCancel = (session: ClientSession, outcome: CancelOutcome) => Promise<void>;

export interface Canceller {
  userId?: string;
  email?: string;
  /** Staff: may cancel any booking, outside its policy, and returns all that is left. */
  admin?: boolean;
}

interface CancellableItem extends SeatRequest {
  cancellation: CancellationPolicy;
  start: string;
  lineTotalMinor: number;
}

const isClosed = (status: string) => status === 'cancelled' || status === 'refunded';

/** Staff return all that is left; a guest, what the policy of each trip allows of it. */
function refundDue(remainingMinor: number, items: CancellableItem[], isStaff: boolean): number {
  const now = new Date();
  const allowed = isStaff
    ? remainingMinor
    : items.reduce(
        (sum, item) =>
          sum +
          evaluateCancellation(item.cancellation, new Date(item.start), now, item.lineTotalMinor)
            .refundMinor,
        0,
      );
  return Math.max(0, Math.min(remainingMinor, allowed));
}

function assertWithinPolicy(items: CancellableItem[]): void {
  for (const item of items) {
    const { allowed, reason } = evaluateCancellation(
      item.cancellation,
      new Date(item.start),
      new Date(),
      item.lineTotalMinor,
    );
    if (!allowed) throw new ConflictException(reason);
  }
}

/** Cancels a booking: one at a time per order, money first, then the seats. */
@Injectable()
export class CancelService {
  constructor(
    private readonly state: OrderStateRepository,
    private readonly refunds: RefundService,
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Payment.name) private readonly payments: Model<Payment>,
  ) {}

  async cancel(orderId: string, actor: Canceller) {
    let order = await this.orders.findById(orderId);
    if (!order) throw new NotFoundException();
    const owns =
      actor.admin ||
      (actor.userId && order.userId === actor.userId) ||
      (actor.email && order.email === actor.email.toLowerCase());
    if (!owns) throw new ForbiddenException();
    if (OPEN_STATUSES.includes(order.status)) {
      if (await this.state.closeUnpaid(orderId, 'cancelled')) {
        const closed = await this.orders.findById(orderId).lean();
        return presentOrder(closed!, []);
      }
      // A payment got there first: carry on with the order as it is now.
      order = await this.orders.findById(orderId);
      if (!order) throw new NotFoundException();
    }
    if (isClosed(order.status)) return presentOrder(order.toObject(), []);
    const items = order.items as unknown as CancellableItem[];
    if (!(await this.state.claimCancel(orderId))) {
      const fresh = await this.orders.findById(orderId).lean();
      if (fresh && isClosed(fresh.status)) return presentOrder(fresh, []);
      throw new ConflictException('CANCEL_IN_PROGRESS');
    }
    return this.closeClaimed(order, items, actor);
  }

  /** Staff choose the amount. There is no change without its record. */
  async cancelByStaff(
    orderId: string,
    request: StaffCancel,
    record: RecordCancel,
  ): Promise<CancelOutcome> {
    const order = isValidObjectId(orderId) ? await this.orders.findById(orderId).lean() : null;
    if (!order) throw new DomainError(404, 'NOT_FOUND');
    if (OPEN_STATUSES.includes(order.status)) {
      return this.closeOpenByStaff(orderId, request, record);
    }
    if (!['paid', 'confirmed'].includes(order.status)) throw new DomainError(409, 'ORDER_CLOSED');
    if (!(await this.state.claimCancel(orderId))) {
      throw new DomainError(409, 'CANCEL_IN_PROGRESS');
    }
    try {
      return await this.closePaidByStaff(orderId, request, record);
    } catch (error) {
      await this.state.releaseCancel(orderId);
      throw error;
    }
  }

  private async closeOpenByStaff(
    orderId: string,
    { reason, refundMinor }: StaffCancel,
    record: RecordCancel,
  ): Promise<CancelOutcome> {
    // Nothing has been taken, so there is nothing to give back.
    if (refundMinor > 0) throw new DomainError(409, 'REFUND_TOO_HIGH');
    const outcome: CancelOutcome = { status: 'cancelled', refundMinor: 0 };
    const isClosedNow = await this.state.closeUnpaid(orderId, 'cancelled', {
      cancelReason: reason,
      alongside: (session) => record(session, outcome),
    });
    // A payment arrived between the read and here: the screen reloads and asks again.
    if (!isClosedNow) throw new DomainError(409, 'ORDER_CLOSED');
    return outcome;
  }

  private async closePaidByStaff(
    orderId: string,
    { reason, refundMinor, actorId }: StaffCancel,
    record: RecordCancel,
  ): Promise<CancelOutcome> {
    // What a failed earlier attempt really sent counts towards what staff ask for now: only the
    // difference goes out, and nothing when more than that has already gone.
    const sent = await this.refunds.returnedUnder(orderId, cancelKeys(orderId));
    // Read under the claim: no other cancel can change the booking now.
    const order = (await this.orders.findById(orderId).lean())!;
    const returned = order.refundedMinor ?? 0;
    const extra = Math.max(0, refundMinor - sent);
    if (extra > 0 && extra > (await this.refundableMinor(orderId, returned))) {
      throw new DomainError(409, 'REFUND_TOO_HIGH');
    }
    const amountMinor = sent + extra;
    const outcome: CancelOutcome = {
      status: returned + extra > 0 ? 'refunded' : 'cancelled',
      refundMinor: amountMinor,
    };
    await this.refundPayment(orderId, extra, { userId: actorId }, sent);
    const items = order.items as unknown as CancellableItem[];
    const note = { at: new Date().toISOString(), text: `Refund ${amountMinor}`, author: actorId };
    await this.state.closeCancelled(orderId, outcome.status, items, note, {
      cancelReason: reason,
      alongside: (session) => record(session, outcome),
    });
    return outcome;
  }

  private async refundableMinor(orderId: string, refundedMinor: number): Promise<number> {
    const rows = await this.payments.find({ orderId }).select('status amountMinor').lean();
    const payments = rows.map(({ status, amountMinor }) => ({
      status: storedValue(PAYMENT_STATUSES, status, 'payment status'),
      amountMinor,
    }));
    return refundableMinorOf({ payments, refundedMinor });
  }

  private async closeClaimed(
    order: { _id: unknown; paymentMode?: string; totals: Order['totals'] },
    items: CancellableItem[],
    actor: Canceller,
  ) {
    const orderId = String(order._id);
    // Pay-on-the-day bookings have taken no money, so there is nothing to refund.
    const unpaid = order.paymentMode === 'pay_on_arrival';
    try {
      const sent = await this.refunds.returnedUnder(orderId, cancelKeys(orderId));
      // Refused only now: money an earlier attempt sent is on the record either way.
      if (!actor.admin) assertWithinPolicy(items);
      // Read under the claim: no other refund can change it now.
      const returned = (await this.orders.findById(orderId).lean())?.refundedMinor ?? 0;
      // What the policy gives this cancel, counting what its earlier attempts already sent.
      const remaining = order.totals.totalMinor - (returned - sent);
      const due = unpaid ? 0 : refundDue(remaining, items, Boolean(actor.admin));
      const extra = Math.max(0, due - sent);
      const refundMinor = sent + extra;
      const status: 'cancelled' | 'refunded' = returned + extra > 0 ? 'refunded' : 'cancelled';
      await this.refundPayment(orderId, extra, actor, sent);
      await this.state.closeCancelled(orderId, status, items, {
        at: new Date().toISOString(),
        text: `Refund ${refundMinor}`,
        author: actor.userId ?? 'guest',
      });
      return { status, refundMinor };
    } catch (error) {
      await this.state.releaseCancel(orderId);
      // The guest is answered as before: a provider fault is a server error to them.
      throw error instanceof ProviderFailedError ? error.cause : error;
    }
  }

  private async refundPayment(
    orderId: string,
    amountMinor: number,
    actor: Canceller,
    alreadySent = 0,
  ) {
    if (amountMinor <= 0) return;
    const payment = await this.payments
      .findOne({ orderId, status: { $in: ['paid', 'partially_refunded'] } })
      .lean();
    if (!payment) return;
    await this.refunds.refund({
      orderId,
      paymentId: String(payment._id),
      amountMinor,
      // With the amount, so a retry repeats itself and a different sum is not mistaken for it.
      idempotencyKey: cancelKey(orderId, amountMinor, alreadySent),
      reason: 'Booking cancelled',
      actorId: actor.userId ?? 'guest',
    });
  }
}
