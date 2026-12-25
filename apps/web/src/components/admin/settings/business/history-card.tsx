import type { AuditEntry } from '@safeadventures/shared';
import { Card } from '@/components/admin/ui/card';
import { formatMoment } from '@/components/admin/ui/format-date';
import { settingsStrings as words } from './strings';

export function HistoryCard({ changes }: { changes: AuditEntry[] }) {
  return (
    <Card title={words.changes}>
      {changes.length === 0 ? (
        <p className="text-sm text-ink-muted">{words.noChanges}</p>
      ) : (
        <ul aria-label={words.changes} className="space-y-2 text-sm">
          {changes.map((change) => (
            <li key={change.id} className="flex flex-wrap justify-between gap-x-4">
              <span className="font-medium">{words.changed(change.actorName)}</span>
              <span className="text-ink-muted">{formatMoment(change.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
