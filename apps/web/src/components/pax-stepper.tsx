'use client';

import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * One guest type with a round 44px minus and plus. The value is announced politely when it
 * changes. Buttons disable at the limits instead of clamping silently.
 */
export function PaxStepper({
  label,
  hint,
  value,
  min = 0,
  max,
  decrementLabel,
  incrementLabel,
  onChange,
  className,
}: {
  label: string;
  /** Small line under the label, such as the age range. */
  hint?: string;
  value: number;
  min?: number;
  max: number;
  /** Accessible names, for example "Fewer adults". */
  decrementLabel: string;
  incrementLabel: string;
  onChange: (value: number) => void;
  className?: string;
}) {
  const button =
    'grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line-strong bg-surface text-ink transition-colors hover:bg-stone disabled:opacity-40 disabled:hover:bg-surface';
  return (
    <div className={cn('flex min-h-14 items-center justify-between gap-3', className)}>
      <div className="min-w-0">
        <p className="text-[15px] font-bold leading-tight text-ink">{label}</p>
        {hint ? <p className="mt-0.5 text-[13px] leading-tight text-ink-muted">{hint}</p> : null}
      </div>
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          aria-label={decrementLabel}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          className={button}
        >
          <Minus className="h-4 w-4" aria-hidden />
        </button>
        <output
          aria-live="polite"
          className="min-w-6 text-center text-base font-bold tabular-nums text-ink"
        >
          {value}
        </output>
        <button
          type="button"
          aria-label={incrementLabel}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          className={button}
        >
          <Plus className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
