import type { PaymentRow } from '@safeadventures/shared';
import { DataTable, type DataTableColumn } from '@/components/admin/ui/data-table';
import { amountText, BookingLink, PaymentStatus, RefundAction, whenText } from './payment-cells';
import { paymentStrings as words } from './strings';

interface Props {
  rows: PaymentRow[];
  mayRefund: boolean;
  isBlocked: boolean;
  onRefund: (row: PaymentRow) => void;
}

function columnsOf({ mayRefund, isBlocked, onRefund }: Props): DataTableColumn<PaymentRow>[] {
  const { columns } = words;
  return [
    { id: 'when', header: columns.when, cell: whenText },
    {
      id: 'booking',
      header: columns.booking,
      isRowHeader: true,
      cell: (row) => <BookingLink row={row} />,
    },
    { id: 'method', header: columns.method, cell: (row) => words.providers[row.provider] },
    { id: 'type', header: columns.type, cell: (row) => words.types[row.type] },
    {
      id: 'amount',
      header: columns.amount,
      align: 'end',
      cell: (row) => <span className="whitespace-nowrap">{amountText(row)}</span>,
    },
    { id: 'status', header: columns.status, cell: (row) => <PaymentStatus row={row} /> },
    {
      id: 'actions',
      header: columns.actions,
      isHeaderHidden: true,
      cell: (row) => <RefundAction {...{ row, mayRefund, isBlocked, onRefund }} />,
    },
  ];
}

/** A table on a wide screen; cards below that. */
export function PaymentList(props: Props) {
  const { rows, mayRefund, isBlocked, onRefund } = props;
  return (
    <>
      <div className="hidden xl:block">
        <DataTable
          label={words.table}
          columns={columnsOf(props)}
          rows={rows}
          getRowKey={(row) => row.id}
        />
      </div>
      <ul aria-label={words.table} className="space-y-3 xl:hidden">
        {rows.map((row) => (
          <li key={row.id} className="rounded-2xl border border-line bg-surface p-3.5 text-sm">
            <div className="flex items-start justify-between gap-3">
              <BookingLink row={row} />
              <PaymentStatus row={row} />
            </div>
            <p className="mt-2 text-base font-extrabold">
              {amountText(row)}
              <span className="ms-2 text-xs font-medium text-ink-muted">
                {words.types[row.type]} · {words.providers[row.provider]} · {whenText(row)}
              </span>
            </p>
            <RefundAction {...{ row, mayRefund, isBlocked, onRefund }} />
          </li>
        ))}
      </ul>
    </>
  );
}
