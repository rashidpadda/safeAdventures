import {
  cancelActionFor,
  formatMoney,
  paidMinorOf,
  refundableMinorOf,
  type OrderDetail,
} from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { paymentLabel } from '../status-view';
import { detailStrings as words } from './strings';

const money = (amountMinor: number) => formatMoney(amountMinor, 'AED', 'en');

interface Line {
  /** Two trips may have the same title. */
  key: string;
  label: string;
  value: string;
  isStrong?: boolean;
}

function linesOf(order: OrderDetail): Line[] {
  const { totals, items, payments } = order;
  const latest = payments.at(-1);
  const lines: Line[] = items.map((item) => ({
    key: item.id,
    label: item.title,
    value: money(item.lineTotalMinor),
  }));
  if (totals.discountMinor > 0) {
    lines.push({
      key: 'discount',
      label: words.discount(order.promoCode),
      value: `-${money(totals.discountMinor)}`,
    });
  }
  lines.push({ key: 'total', label: words.total, value: money(totals.totalMinor), isStrong: true });
  lines.push({ key: 'vat', label: words.vat, value: money(totals.taxMinor) });
  if (latest) {
    lines.push({
      key: 'provider',
      label: words.providers[latest.provider],
      value: paymentLabel(order.paymentState),
    });
  }
  lines.push({
    key: 'paid',
    label: words.paid,
    value: money(paidMinorOf(payments)),
    isStrong: true,
  });
  if (order.refundedMinor > 0) {
    lines.push({ key: 'refunded', label: words.refunded, value: money(order.refundedMinor) });
  }
  if (order.pendingRefundMinor > 0) {
    lines.push({
      key: 'pending',
      label: words.refundPending,
      value: money(order.pendingRefundMinor),
    });
  }
  // Offered only while the booking is still open to a cancellation.
  if (cancelActionFor(order.status)) {
    lines.push({
      key: 'refundable',
      label: words.refundable,
      value: money(refundableMinorOf(order)),
    });
  }
  return lines;
}

export function PaymentCard({ order }: { order: OrderDetail }) {
  return (
    <Card title={words.payment}>
      <dl className="space-y-2 text-sm">
        {linesOf(order).map((line) => (
          <div
            key={line.key}
            className={`flex justify-between gap-4 ${line.isStrong ? 'text-base font-extrabold' : ''}`}
          >
            <dt>{line.label}</dt>
            <dd className="text-end font-semibold">{line.value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
