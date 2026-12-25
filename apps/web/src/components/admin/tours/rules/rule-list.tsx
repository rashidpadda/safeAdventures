import { DataTable, type DataTableColumn } from '@/components/admin/ui/data-table';
import { RuleButtons, RuleStatus, RuleSwitch, type RuleActions, type RuleRow } from './rule-cells';
import { changeText, whenText } from './rule-text';
import { ruleStrings as words } from './strings';

function columnsOf(actions: RuleActions): DataTableColumn<RuleRow>[] {
  const { columns } = words;
  return [
    {
      id: 'rule',
      header: columns.rule,
      isRowHeader: true,
      cell: ({ rule, name }) => (
        <>
          <span className="[overflow-wrap:anywhere]">{name}</span>
          <span className="block text-xs font-medium text-ink-muted">
            {words.priority(rule.priority)}
          </span>
        </>
      ),
    },
    { id: 'when', header: columns.when, cell: ({ rule }) => whenText(rule) },
    { id: 'change', header: columns.change, cell: ({ rule }) => changeText(rule) },
    { id: 'status', header: columns.status, cell: (row) => <RuleStatus {...row} /> },
    { id: 'on', header: columns.on, cell: (row) => <RuleSwitch {...row} actions={actions} /> },
    {
      id: 'actions',
      header: columns.actions,
      isHeaderHidden: true,
      cell: (row) => <RuleButtons row={row} actions={actions} />,
    },
  ];
}

/** A table where there is room for it; on a phone, one card for each rule. */
export function RuleList({ rows, actions }: { rows: RuleRow[]; actions: RuleActions }) {
  return (
    <>
      <div className="hidden md:block">
        <DataTable
          label={words.table}
          columns={columnsOf(actions)}
          rows={rows}
          getRowKey={(row) => row.rule.id}
        />
      </div>
      <ul aria-label={words.table} className="space-y-3 md:hidden">
        {rows.map((row) => (
          <li key={row.rule.id} className="rounded-2xl border border-line p-3.5 text-sm text-ink">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 font-bold [overflow-wrap:anywhere]">{row.name}</p>
              <RuleStatus {...row} />
            </div>
            <p className="mt-1 font-medium">
              {whenText(row.rule)}: {changeText(row.rule)}
            </p>
            <p className="text-xs text-ink-muted">{words.priority(row.rule.priority)}</p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <span className="flex items-center gap-1">
                <RuleSwitch {...row} actions={actions} />
                <span aria-hidden>{words.columns.on}</span>
              </span>
              <RuleButtons row={row} actions={actions} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
