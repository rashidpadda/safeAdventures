import { useRef, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';

export interface TabItem<Id extends string> {
  id: Id;
  label: string;
  count?: number;
}

/** Arrow keys, Home and End move between tabs, as in the WAI-ARIA tabs pattern. */
function nextIndex(key: string, index: number, length: number): number | null {
  if (key === 'ArrowRight') return (index + 1) % length;
  if (key === 'ArrowLeft') return (index - 1 + length) % length;
  if (key === 'Home') return 0;
  if (key === 'End') return length - 1;
  return null;
}

/**
 * Pill tabs with counts. The screen renders the panel and gives it `id={panelId}`,
 * `role="tabpanel"` and `aria-label`.
 */
export function Tabs<Id extends string>({
  label,
  items,
  value,
  onChange,
  panelId,
}: {
  label: string;
  items: readonly TabItem<Id>[];
  value: Id;
  onChange: (id: Id) => void;
  panelId: string;
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  function handleKeyDown(event: KeyboardEvent, index: number) {
    const target = nextIndex(event.key, index, items.length);
    const item = target === null ? undefined : items[target];
    if (target === null || !item) return;
    event.preventDefault();
    onChange(item.id);
    buttons.current[target]?.focus();
  }

  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-2">
      {items.map((item, index) => {
        const isSelected = item.id === value;
        return (
          <button
            key={item.id}
            ref={(element) => {
              buttons.current[index] = element;
            }}
            type="button"
            role="tab"
            aria-selected={isSelected}
            aria-controls={panelId}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              'inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-bold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink',
              isSelected ? 'bg-ink text-white' : 'border border-line-strong bg-surface text-ink',
            )}
          >
            {item.label}
            {item.count === undefined ? null : (
              <span className={isSelected ? 'text-amber' : 'text-ink-muted'}>
                {item.count.toLocaleString('en')}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
