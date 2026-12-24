import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { kitStrings } from './strings';

export type StateKind = 'loading' | 'empty' | 'error' | 'noPermission' | 'unavailable';

const words = kitStrings.state;
const DEFAULTS: Record<StateKind, { title: string; body?: string }> = {
  loading: { title: words.loading },
  empty: { title: words.emptyTitle },
  error: { title: words.errorTitle, body: words.errorBody },
  noPermission: { title: words.noPermissionTitle, body: words.noPermissionBody },
  unavailable: { title: words.unavailableTitle, body: words.unavailableBody },
};

/** What a screen shows instead of its content. Errors are announced; the rest are polite. */
export function StatePanel({
  kind,
  title,
  body,
  onRetry,
  className,
}: {
  kind: StateKind;
  title?: string;
  body?: string;
  onRetry?: () => void;
  className?: string;
}) {
  const text = body ?? DEFAULTS[kind].body;
  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex flex-col items-center gap-3 rounded-2xl border border-line bg-surface px-6 py-12 text-center',
        kind === 'loading' && 'motion-safe:animate-pulse',
        className,
      )}
    >
      <p className="text-base font-bold text-ink">{title ?? DEFAULTS[kind].title}</p>
      {text ? <p className="max-w-md text-sm text-ink-muted">{text}</p> : null}
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          {words.retry}
        </Button>
      ) : null}
    </div>
  );
}
