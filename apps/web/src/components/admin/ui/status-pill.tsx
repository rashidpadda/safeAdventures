import { cn } from '@/lib/cn';

export type StatusTone = 'success' | 'warning' | 'danger' | 'neutral' | 'info';

const TONE_CLASSES: Record<StatusTone, string> = {
  success: 'bg-tone-success-soft text-tone-success',
  warning: 'bg-tone-warning-soft text-tone-warning',
  danger: 'bg-tone-danger-soft text-tone-danger',
  neutral: 'bg-tone-neutral-soft text-tone-neutral',
  info: 'bg-tone-info-soft text-tone-info',
};

/** A status in words with a coloured dot. The label carries the meaning; colour only helps. */
export function StatusPill({ tone, label }: { tone: StatusTone; label: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-[26px] items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-bold',
        TONE_CLASSES[tone],
      )}
    >
      <span className="h-[7px] w-[7px] rounded-full bg-current" aria-hidden />
      {label}
    </span>
  );
}
