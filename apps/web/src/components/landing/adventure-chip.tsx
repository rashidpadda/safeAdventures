import { cn } from '@/lib/cn';

/** One experience chip. Toggle button: pressed shows its details in the panel below. */
export function AdventureChip({
  label,
  selected,
  controls,
  onSelect,
}: {
  label: string;
  selected: boolean;
  controls: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-controls={controls}
      onClick={onSelect}
      className={cn(
        'inline-flex h-11 items-center rounded-full border px-4 text-sm font-semibold transition-colors',
        selected
          ? 'border-terracotta-deep bg-peach text-terracotta-deep'
          : 'border-[#d6d1c6] bg-surface text-ink hover:bg-stone',
      )}
    >
      {label}
    </button>
  );
}
