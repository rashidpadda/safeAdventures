import type { OrderDetail } from '@safeadventures/shared';
import type { ReactNode } from 'react';
import { Card } from '@/components/admin/ui/card';
import { formatMoment } from '@/components/admin/ui/format-date';
import { activityOf } from './detail-view';
import { detailStrings as words } from './strings';

/** Notes and recorded changes. `children` is where the note form goes. */
export function ActivityCard({ order, children }: { order: OrderDetail; children?: ReactNode }) {
  const activity = activityOf(order);
  return (
    <Card title={words.activity}>
      {activity.length === 0 ? (
        <p className="text-sm text-ink-muted">{words.noActivity}</p>
      ) : (
        <ol className="space-y-4 text-sm">
          {activity.map((entry, index) => (
            <li key={index} className="border-s-2 border-line ps-3">
              <p className="font-bold">{entry.title}</p>
              <p className="text-xs text-ink-muted">
                {formatMoment(entry.createdAt)} · {entry.by}
              </p>
              {entry.text ? <p className="mt-1 break-words">{entry.text}</p> : null}
            </li>
          ))}
        </ol>
      )}
      {children}
    </Card>
  );
}
