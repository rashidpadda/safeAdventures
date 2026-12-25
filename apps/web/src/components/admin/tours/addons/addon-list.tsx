import { formatMoney, type Addon } from '@safeadventures/shared';
import { DataTable, type DataTableColumn } from '@/components/admin/ui/data-table';
import { Button } from '@/components/ui/button';
import { addonStrings as words } from './strings';

export interface AddonActions {
  isBusy: boolean;
  /** Editing sets a price; putting on or off sale does not. */
  mayPrice: boolean;
  onToggle: (addon: Addon, isActive: boolean) => void;
  onEdit: (addon: Addon) => void;
}

function OnSale({ addon, actions }: { addon: Addon; actions: AddonActions }) {
  return (
    <label className="grid h-11 w-11 cursor-pointer place-items-center">
      <input
        type="checkbox"
        aria-label={words.onFor(addon.name.en)}
        className="h-6 w-6 cursor-pointer accent-terracotta aria-disabled:opacity-50"
        // Not `disabled` while saving: that would throw keyboard focus off the box.
        aria-disabled={actions.isBusy}
        checked={addon.isActive}
        onChange={(event) => {
          if (!actions.isBusy) actions.onToggle(addon, event.target.checked);
        }}
      />
    </label>
  );
}

function EditButton({ addon, actions }: { addon: Addon; actions: AddonActions }) {
  return (
    <Button
      variant="outline"
      size="sm"
      aria-label={words.editFor(addon.name.en)}
      disabled={actions.isBusy || !actions.mayPrice}
      onClick={() => actions.onEdit(addon)}
    >
      {words.edit}
    </Button>
  );
}

const chargedText = (addon: Addon) => (addon.perPax ? words.perPax : words.once);

/** A name typed without spaces still breaks, so it cannot push the buttons off screen. */
const WRAP = '[overflow-wrap:anywhere]';

function columnsOf(actions: AddonActions): DataTableColumn<Addon>[] {
  const { columns } = words;
  return [
    {
      id: 'name',
      header: columns.name,
      isRowHeader: true,
      cell: (addon) => <span className={WRAP}>{addon.name.en}</span>,
    },
    {
      id: 'price',
      header: columns.price,
      cell: (addon) => formatMoney(addon.priceMinor, 'AED', 'en'),
    },
    { id: 'charged', header: columns.charged, cell: chargedText },
    { id: 'maxQty', header: columns.maxQty, cell: (addon) => addon.maxQty },
    {
      id: 'onSale',
      header: columns.onSale,
      cell: (addon) => <OnSale addon={addon} actions={actions} />,
    },
    {
      id: 'actions',
      header: columns.actions,
      isHeaderHidden: true,
      cell: (addon) => <EditButton addon={addon} actions={actions} />,
    },
  ];
}

/** A table where there is room for it; on a phone, one card for each extra. */
export function AddonList({ addons, actions }: { addons: Addon[]; actions: AddonActions }) {
  return (
    <>
      <div className="hidden md:block">
        <DataTable
          label={words.table}
          columns={columnsOf(actions)}
          rows={addons}
          getRowKey={(addon) => addon.id}
        />
      </div>
      <ul aria-label={words.table} className="space-y-3 md:hidden">
        {addons.map((addon) => (
          <li key={addon.id} className="rounded-2xl border border-line p-3.5 text-sm text-ink">
            <p className={`font-bold ${WRAP}`}>{addon.name.en}</p>
            <p className="mt-1 font-medium">
              {formatMoney(addon.priceMinor, 'AED', 'en')} · {chargedText(addon)}
            </p>
            <p className="text-xs text-ink-muted">{words.mostOf(addon.maxQty)}</p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <span className="flex items-center gap-1">
                <OnSale addon={addon} actions={actions} />
                <span aria-hidden>{words.columns.onSale}</span>
              </span>
              <EditButton addon={addon} actions={actions} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
