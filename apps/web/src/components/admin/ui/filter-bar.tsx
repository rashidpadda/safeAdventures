import { Search } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { controlClass } from '@/components/ui/field';
import { cn } from '@/lib/cn';

/** The row above a list: a search box, then the list's own filters as children. */
export function FilterBar({
  searchLabel,
  searchValue,
  onSearchChange,
  children,
}: {
  searchLabel: string;
  searchValue: string;
  onSearchChange: (value: string) => void;
  children?: ReactNode;
}) {
  const searchId = useId();
  return (
    <div role="search" className="flex flex-wrap items-center gap-3">
      <div className="relative min-w-0 flex-[1_1_260px]">
        <label htmlFor={searchId} className="sr-only">
          {searchLabel}
        </label>
        <Search
          className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
          aria-hidden
        />
        <input
          id={searchId}
          type="search"
          maxLength={100}
          className={cn(controlClass, 'h-11 ps-10')}
          placeholder={searchLabel}
          value={searchValue}
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </div>
      {children}
    </div>
  );
}
