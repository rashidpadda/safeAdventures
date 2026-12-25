import { Button } from '@/components/ui/button';
import { kitStrings } from './strings';

/** Shown over a screen that was kept because reading it again failed. */
export function StaleNotice({ onRefresh }: { onRefresh: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-xl bg-status-warning-bg px-4 py-3 text-status-warning-text"
    >
      <p className="min-w-0 flex-1 text-sm font-semibold">{kitStrings.stale.body}</p>
      <Button variant="outline" size="sm" onClick={onRefresh}>
        {kitStrings.stale.action}
      </Button>
    </div>
  );
}
