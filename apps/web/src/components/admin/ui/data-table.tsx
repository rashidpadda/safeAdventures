import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface DataTableColumn<Row> {
  id: string;
  header: string;
  cell: (row: Row) => ReactNode;
  /** `end` for numbers and money. */
  align?: 'start' | 'end';
  /** The column that names the row; rendered as a row header. */
  isRowHeader?: boolean;
  /** Keep the header for screen readers only, for example an actions column. */
  isHeaderHidden?: boolean;
}

/**
 * Admin table. It scrolls sideways inside its own box on narrow screens, so the page never does;
 * the box is focusable and named so it can be scrolled from the keyboard.
 */
export function DataTable<Row>({
  label,
  columns,
  rows,
  getRowKey,
  footer,
}: {
  /** Accessible name of the table. */
  label: string;
  columns: readonly DataTableColumn<Row>[];
  rows: readonly Row[];
  getRowKey: (row: Row) => string;
  /** A closing row, for totals: what goes under each column, by column id. */
  footer?: Readonly<Record<string, ReactNode>>;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      // `relative` keeps the screen-reader-only header of a far column inside the box.
      className="relative overflow-x-auto rounded-2xl border border-line focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-ink"
    >
      <table className="w-full border-collapse text-start text-sm text-ink">
        <caption className="sr-only">{label}</caption>
        <thead className="bg-ivory">
          <tr>
            {columns.map((column) => (
              <th
                key={column.id}
                scope="col"
                className={cn(
                  'whitespace-nowrap px-3.5 py-3 text-xs font-bold uppercase tracking-wide text-ink-muted',
                  column.align === 'end' ? 'text-end' : 'text-start',
                )}
              >
                <span className={column.isHeaderHidden ? 'sr-only' : undefined}>
                  {column.header}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={getRowKey(row)} className="border-t border-line">
              {columns.map((column) => {
                const Cell = column.isRowHeader ? 'th' : 'td';
                return (
                  <Cell
                    key={column.id}
                    scope={column.isRowHeader ? 'row' : undefined}
                    className={cn(
                      'px-3.5 py-3 align-middle',
                      column.align === 'end' ? 'text-end' : 'text-start',
                      column.isRowHeader ? 'font-bold' : 'font-medium',
                    )}
                  >
                    {column.cell(row)}
                  </Cell>
                );
              })}
            </tr>
          ))}
        </tbody>
        {footer ? (
          <tfoot className="bg-ivory">
            <tr className="border-t border-line">
              {columns.map((column) => {
                const Cell = column.isRowHeader ? 'th' : 'td';
                return (
                  <Cell
                    key={column.id}
                    scope={column.isRowHeader ? 'row' : undefined}
                    className={cn(
                      'px-3.5 py-3 font-bold',
                      column.align === 'end' ? 'text-end' : 'text-start',
                    )}
                  >
                    {footer[column.id]}
                  </Cell>
                );
              })}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}
