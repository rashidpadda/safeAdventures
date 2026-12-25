import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { evaluateCancellation, type CancellationPolicy } from '@safeadventures/shared';
import { Model } from 'mongoose';
import { ProviderFailedError, RefundService } from '../admin/refunds/refund.service';
import { Order, Payment } from '../schemas';
import { presentOrder } from './order-presenter';
import { OPEN_STATUSES, OrderStateRepository, type SeatRequest } from './order-state.repository';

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
    if (!actor.admin) assertWithinPolicy(items);
    if (!(await this.state.claimCancel(orderId))) {
      const fresh = await this.orders.findById(orderId).lean();
      if (fresh && isClosed(fresh.status)) return presentOrder(fresh, []);
      throw new ConflictException('CANCEL_IN_PROGRESS');
    }
    return this.closeClaimed(order, items, actor);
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
      // Read under the claim: no other refund can change it now.
      const returned = (await this.orders.findById(orderId).lean())?.refundedMinor ?? 0;
      const remaining = order.totals.totalMinor - returned;
      const refundMinor = unpaid ? 0 : refundDue(remaining, items, Boolean(actor.admin));
      const status: 'cancelled' | 'refunded' =
        returned + refundMinor > 0 ? 'refunded' : 'cancelled';
      await this.refundPayment(orderId, refundMinor, actor);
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

  private async refundPayment(orderId: string, amountMinor: number, actor: Canceller) {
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
      idempotencyKey: `cancel:${orderId}:${amountMinor}`,
      reason: 'Booking cancelled',
      actorId: actor.userId ?? 'guest',
    });
  }
}
