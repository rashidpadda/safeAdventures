import type { Customer } from '@safeadventures/shared';
import { DataTable, type DataTableColumn } from '@/components/admin/ui/data-table';
import { CustomerName, sourceText, spendText, tripText } from './customer-cells';
import { customerStrings as words } from './strings';

const { columns } = words;

const COLUMNS: DataTableColumn<Customer>[] = [
  {
    id: 'customer',
    header: columns.customer,
    isRowHeader: true,
    cell: (person) => <CustomerName person={person} />,
  },
  { id: 'bookings', header: columns.bookings, align: 'end', cell: (person) => person.bookings },
  { id: 'spend', header: columns.spend, align: 'end', cell: spendText },
  { id: 'trip', header: columns.trip, cell: tripText },
  { id: 'source', header: columns.source, cell: sourceText },
];

/** A table where there is room for it; on a phone, one card for each person. */
export function CustomerList({ people }: { people: Customer[] }) {
  return (
    <>
      <div className="hidden lg:block">
        <DataTable
          label={words.table}
          columns={COLUMNS}
          rows={people}
          getRowKey={(person) => person.id}
        />
      </div>
      <ul aria-label={words.table} className="space-y-3 lg:hidden">
        {people.map((person) => (
          <li key={person.id} className="rounded-2xl border border-line bg-surface p-3.5 text-sm">
            <CustomerName person={person} />
            <p className="mt-2 font-medium">
              {words.bookingCount(person.bookings)} · {spendText(person)}
            </p>
            <p className="text-ink-muted">{tripText(person)}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
