'use client';

import { cn } from '@/lib/cn';

/**
 * Two-thumb range slider built on two native range inputs, so keyboard (arrows, Home, End,
 * Page Up/Down), screen readers and touch work without custom handlers. Thumbs have a 44px touch
 * area (see `.sa-range` in globals.css). The filled part is positioned with logical offsets, so in
 * RTL it fills from the right, matching how the browser flips native range inputs.
 */
export function RangeSlider({
  min,
  max,
  step = 1,
  value,
  onChange,
  minLabel,
  maxLabel,
  formatValue,
  className,
}: {
  min: number;
  max: number;
  step?: number;
  /** [low, high], both within [min, max]. */
  value: readonly [number, number];
  onChange: (value: [number, number]) => void;
  /** Accessible names of the two thumbs, already translated. */
  minLabel: string;
  maxLabel: string;
  /** Spoken value, for example "AED 129". Defaults to the plain number. */
  formatValue?: (value: number) => string;
  className?: string;
}) {
  const span = Math.max(max - min, 1);
  const low = Math.min(Math.max(value[0], min), max);
  const high = Math.min(Math.max(value[1], min), max);
  const start = ((low - min) / span) * 100;
  const end = ((high - min) / span) * 100;
  const text = (n: number) => (formatValue ? formatValue(n) : String(n));
  return (
    <div className={cn('relative h-11 w-full touch-pan-y', className)}>
      <div
        aria-hidden
        className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-stone"
      />
      <div
        aria-hidden
        className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-terracotta"
        style={{ insetInlineStart: `${start}%`, insetInlineEnd: `${100 - end}%` }}
      />
      <input
        type="range"
        className="sa-range"
        min={min}
        max={max}
        step={step}
        value={low}
        aria-label={minLabel}
        aria-valuetext={text(low)}
        // When both thumbs sit at the top end the low one must stay reachable.
        style={{ zIndex: low > min + span / 2 ? 2 : 1 }}
        onChange={(event) => onChange([Math.min(Number(event.target.value), high), high])}
      />
      <input
        type="range"
        className="sa-range"
        min={min}
        max={max}
        step={step}
        value={high}
        aria-label={maxLabel}
        aria-valuetext={text(high)}
        style={{ zIndex: low > min + span / 2 ? 1 : 2 }}
        onChange={(event) => onChange([low, Math.max(Number(event.target.value), low)])}
      />
    </div>
  );
}
