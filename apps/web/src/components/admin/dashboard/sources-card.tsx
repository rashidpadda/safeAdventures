import type { Dashboard } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { dashboardStrings as words } from './strings';

/** The website is the only channel today, so this is one line until more exist. */
export function SourcesCard({ sources }: { sources: Dashboard['bySource'] }) {
  return (
    <Card title={words.sources} description={words.sourcesToday}>
      <dl className="space-y-2 text-sm">
        {sources.map(({ source, bookings }) => (
          <div key={source} className="flex justify-between gap-4">
            <dt>{words.sourceNames[source]}</dt>
            <dd className="font-bold">{bookings}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
