import type { PaymentRow } from '@safeadventures/shared';
import { formatMoment } from '@/components/admin/ui/format-date';
import { StatusPill, type StatusTone } from '@/components/admin/ui/status-pill';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { money } from './money';
import { paymentStrings as words } from './strings';

const TONES: Record<PaymentRow['status'], StatusTone> = {
  requires_action: 'warning',
  due: 'info',
  paid: 'success',
  failed: 'danger',
  partially_refunded: 'neutral',
  refunded: 'neutral',
  cancelled: 'neutral',
};

export const PaymentStatus = ({ row }: { row: PaymentRow }) => (
  <span className="inline-flex flex-col items-end gap-1 xl:items-start">
    <StatusPill tone={TONES[row.status]} label={words.statuses[row.status]} />
    {row.pendingRefundMinor > 0 ? (
      <StatusPill tone="warning" label={words.pendingRow(money(row.pendingRefundMinor))} />
    ) : null}
  </span>
);

export const amountText = (row: PaymentRow) =>
  `${row.type === 'refund' ? '−' : ''}${money(row.amountMinor)}`;

export const whenText = (row: PaymentRow) => formatMoment(row.createdAt);

export function BookingLink({ row }: { row: PaymentRow }) {
  return (
    <span className="[overflow-wrap:anywhere]">
      <Link href={`/admin/bookings/${row.orderId}`} className="font-bold underline">
        {row.reference}
      </Link>
      <span className="block text-xs font-medium text-ink-muted">{row.guestName}</span>
    </span>
  );
}

/** Only a payment with money left to give back, and only for those who may refund. */
export function RefundAction({
  row,
  mayRefund,
  isBlocked,
  onRefund,
}: {
  row: PaymentRow;
  mayRefund: boolean;
  /** Set while the list may be out of date: what is left to refund is not known. */
  isBlocked: boolean;
  onRefund: (row: PaymentRow) => void;
}) {
  if (!mayRefund || row.refundableMinor === 0) return null;
  return (
    <Button
      variant="outline"
      size="sm"
      aria-label={words.refundOf(row.reference)}
      // Not `disabled`: the dialog returns the keyboard here while the list is being read again.
      aria-disabled={isBlocked}
      className="aria-disabled:opacity-50"
      onClick={() => {
        if (!isBlocked) onRefund(row);
      }}
    >
      {words.refund}
    </Button>
  );
}
