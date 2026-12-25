import { formatMoney, type CustomerSummary } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { customerStrings as words } from './strings';

/** Figures over everyone, whatever the list below is filtered to. */
export function CustomerFigures({ summary }: { summary: CustomerSummary }) {
  const { customers, newThisMonth, returningPercent, averageSpendMinor } = summary;
  const figures = [
    [words.figures.customers, String(customers), words.figures.newThisMonth(newThisMonth)],
    [
      words.figures.returning,
      returningPercent === null ? words.figures.none : `${returningPercent}%`,
      words.figures.returningNote,
    ],
    [
      words.figures.averageSpend,
      averageSpendMinor === null ? words.figures.none : formatMoney(averageSpendMinor, 'AED', 'en'),
      words.figures.averageNote,
    ],
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {figures.map(([label, value, note]) => (
        <Card key={label} className="p-3 last:col-span-2 sm:p-6 sm:last:col-span-1">
          <dt className="text-sm font-semibold text-ink-muted">{label}</dt>
          <dd className="text-xl font-extrabold [overflow-wrap:anywhere] sm:text-2xl">{value}</dd>
          <dd className="text-xs text-ink-muted">{note}</dd>
        </Card>
      ))}
    </dl>
  );
}
