import { formatMoney, type Promo, type PromoStats } from '@safeadventures/shared';
import { DataTable, type DataTableColumn } from '@/components/admin/ui/data-table';
import { PromoButtons, PromoStatus, type PromoActions } from './promo-cells';
import { conditionsText, discountText, validityText } from './promo-view';
import { promoStrings as words } from './strings';

interface Props {
  promos: Promo[];
  stats: PromoStats | null;
  actions: PromoActions;
}

const revenueOf = (stats: PromoStats | null, code: string) => {
  const found = stats?.codes.find((entry) => entry.code === code);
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
    { id: 'code', header: columns.code, isRowHeader: true, cell: (promo) => promo.code },
    { id: 'discount', header: columns.discount, cell: (promo) => <Discount promo={promo} /> },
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
  const { promos, actions } = props;
  return (
    <>
      <div className="hidden xl:block">
        <DataTable
          label={words.table}
          columns={columnsOf(props)}
          rows={promos}
          getRowKey={(promo) => promo.id}
        />
      </div>
      <ul aria-label={words.table} className="space-y-3 xl:hidden">
        {promos.map((promo) => (
          <li key={promo.id} className="rounded-2xl border border-line bg-surface p-3.5 text-sm">
            <div className="flex items-start justify-between gap-3">
              <p className="font-bold [overflow-wrap:anywhere]">{promo.code}</p>
              <PromoStatus promo={promo} />
            </div>
            <p className="mt-1 font-medium">
              <Discount promo={promo} />
            </p>
            <p className="my-2 text-ink-muted">
              {words.usedOf(promo.usedCount, promo.usageLimit)} · {validityText(promo)}
            </p>
            <PromoButtons promo={promo} actions={actions} />
          </li>
        ))}
      </ul>
    </>
  );
}
