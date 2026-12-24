import { formatMoney, type Promo, type PromoStats } from '@safeadventures/shared';
import { DataTable, type DataTableColumn } from '@/components/admin/ui/data-table';
import { cn } from '@/lib/cn';
import {
  EditButton,
  PromoButtons,
  PromoStatus,
  PromoSwitch,
  type PromoActions,
} from './promo-cells';
import { conditionsText, discountText, validityText } from './promo-view';
import { promoStrings as words } from './strings';

interface Props {
  promos: Promo[];
  stats: PromoStats | null;
  actions: PromoActions;
  /** An editor beside the list leaves no room for the table below 1440. */
  isBesideEditor: boolean;
}

const revenueOf = (stats: PromoStats | null, code: string) => {
  if (!stats) return words.notLoaded;
  const found = stats.codes.find((entry) => entry.code === code);
  return found ? formatMoney(found.revenueMinor, 'AED', 'en') : '—';
};

function Discount({ promo }: { promo: Promo }) {
  return (
    <>
      {discountText(promo.discount)}
      <span className="block text-xs font-medium text-ink-muted">{conditionsText(promo)}</span>
    </>
  );
}

function columnsOf({ stats, actions }: Props): DataTableColumn<Promo>[] {
  const { columns } = words;
  return [
    {
      // Code and discount share a column: the editor takes the room beside the table.
      id: 'code',
      header: columns.code,
      isRowHeader: true,
      cell: (promo) => (
        <>
          {promo.code}
          <span className="block font-medium">
            <Discount promo={promo} />
          </span>
        </>
      ),
    },
    {
      id: 'used',
      header: columns.used,
      cell: (promo) => words.usedOf(promo.usedCount, promo.usageLimit),
    },
    { id: 'revenue', header: columns.revenue, cell: (promo) => revenueOf(stats, promo.code) },
    { id: 'valid', header: columns.valid, cell: (promo) => validityText(promo) },
    { id: 'status', header: columns.status, cell: (promo) => <PromoStatus promo={promo} /> },
    {
      id: 'actions',
      header: columns.actions,
      isHeaderHidden: true,
      cell: (promo) => <PromoButtons promo={promo} actions={actions} />,
    },
  ];
}

/** A table on a wide screen; cards below that, as the columns do not fit. */
export function PromoList(props: Props) {
  const { promos, actions, isBesideEditor } = props;
  return (
    <>
      <div className={cn('hidden', isBesideEditor ? 'min-[1440px]:block' : 'xl:block')}>
        <DataTable
          label={words.table}
          columns={columnsOf(props)}
          rows={promos}
          getRowKey={(promo) => promo.id}
        />
      </div>
      <ul
        aria-label={words.table}
        className={cn('space-y-3', isBesideEditor ? 'min-[1440px]:hidden' : 'xl:hidden')}
      >
        {promos.map((promo) => (
          <li key={promo.id} className="rounded-2xl border border-line bg-surface p-3.5 text-sm">
            <div className="flex items-start justify-between gap-3">
              <p className="font-bold [overflow-wrap:anywhere]">{promo.code}</p>
              <PromoStatus promo={promo} />
            </div>
            <p className="mt-1 font-medium">
              <Discount promo={promo} />
            </p>
            <p className="mt-2 text-ink-muted">
              {words.usedOf(promo.usedCount, promo.usageLimit)} · {validityText(promo)}
            </p>
            <p className="text-ink-muted">
              {words.revenueLine(revenueOf(props.stats, promo.code))}
            </p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <PromoSwitch promo={promo} actions={actions} />
              <EditButton promo={promo} actions={actions} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
