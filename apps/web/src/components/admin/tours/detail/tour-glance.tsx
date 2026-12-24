import { formatMoney, type Product } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { tourDetailStrings as words } from './strings';

/** The facts staff check first. Editing them comes with the tour's tabs. */
export function TourGlance({ tour, serviceName }: { tour: Product; serviceName: string }) {
  const facts = [
    [words.facts.from, words.fromPrice(formatMoney(tour.fromPriceMinor, 'AED', 'en'))],
    [words.facts.service, serviceName],
    [words.facts.packages, tour.variants.filter((variant) => variant.isActive).length],
    [words.facts.duration, words.minutes(tour.durationMinutes)],
  ] as const;
  return (
    <Card title={words.glance}>
      <dl className="grid gap-4 sm:grid-cols-2">
        {facts.map(([term, value]) => (
          <div key={term}>
            <dt className="text-xs font-semibold text-ink-muted">{term}</dt>
            <dd className="mt-0.5 text-sm font-bold">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
