import { formatMoney, gulfDate, type OrderListItem } from '@safeadventures/shared';
import { DataTable, type DataTableColumn } from '@/components/admin/ui/data-table';
import { formatDay, formatMoment } from '@/components/admin/ui/format-date';
import { StatusPill } from '@/components/admin/ui/status-pill';
import { Link } from '@/i18n/routing';
import { paymentLabel, statusViewOf } from './status-view';
import { bookingsStrings as words } from './strings';

const NOTE = 'block text-xs font-medium text-ink-muted';

const guestCount = ({ pax }: OrderListItem) => pax.adult + pax.child + pax.infant;

function columnsFor(today: string): DataTableColumn<OrderListItem>[] {
  return [
    {
      id: 'reference',
      header: words.columns.reference,
      isRowHeader: true,
      cell: (row) => (
        <>
          <Link
            href={`/admin/bookings/${row.id}`}
            className="inline-flex min-h-11 items-center whitespace-nowrap text-terracotta-deep underline underline-offset-4"
          >
            {row.reference}
          </Link>
          <span className={NOTE}>{words.booked(formatMoment(row.bookedAt))}</span>
        </>
      ),
    },
    {
      id: 'guest',
      header: words.columns.guest,
      cell: (row) => (
        <>
          <span className="block max-w-[16rem] break-words font-bold">{row.guestName}</span>
          <span className={NOTE}>{words.guests(guestCount(row))}</span>
        </>
      ),
    },
    {
      id: 'tour',
      header: words.columns.tour,
      cell: (row) =>
        row.items.map((item, index) => (
          <span key={index} className={index === 0 ? 'block' : NOTE}>
            {item.title} · {item.variant}
          </span>
        )),
    },
    {
      id: 'trip',
      header: words.columns.trip,
      cell: (row) => (
        <>
          <span className="block whitespace-nowrap font-bold">
            {row.items[0] ? formatDay(row.items[0].date) : null}
          </span>
          <span className={`${NOTE} max-w-[16rem] break-words`}>
            {row.items[0]?.slot} · {row.pickup || words.noPickup}
          </span>
        </>
      ),
    },
    {
      id: 'channel',
      header: words.columns.channel,
      cell: (row) => words.channels[row.source],
    },
    {
      id: 'total',
      header: words.columns.total,
      align: 'end',
      cell: (row) => (
        <>
          <span className="block whitespace-nowrap font-bold">
            {formatMoney(row.totalMinor, row.currency, 'en')}
          </span>
          <span className={NOTE}>{paymentLabel(row.paymentState)}</span>
        </>
      ),
    },
    {
      id: 'status',
      header: words.columns.status,
      cell: (row) => <StatusPill {...statusViewOf(row, today)} />,
    },
  ];
}

export function BookingsTable({ rows }: { rows: readonly OrderListItem[] }) {
  return (
    <DataTable
      label={words.table}
      columns={columnsFor(gulfDate(new Date()))}
      rows={rows}
      getRowKey={(row) => row.id}
    />
  );
}
