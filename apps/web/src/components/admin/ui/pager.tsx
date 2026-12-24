import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { pageItems, pageRange } from './pager-range';
import { kitStrings } from './strings';

const words = kitStrings.pager;
const BUTTON =
  'grid h-11 min-w-11 place-items-center rounded-xl px-2 text-sm font-bold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-ink disabled:opacity-40';

/** "Showing 1 to 25 of 60" with numbered pages. Renders nothing for an empty list. */
export function Pager({
  page: requestedPage,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  const { first, last, pageCount, page } = pageRange(requestedPage, pageSize, total);
  if (total === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-[13.5px] text-ink-muted">{words.range(first, last, total)}</p>
      <nav aria-label={words.label} className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          className={cn(BUTTON, 'text-ink hover:bg-stone')}
          aria-label={words.previous}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
        </button>
        {pageItems(page, pageCount).map((item, index) =>
          item === 'gap' ? (
            <span key={`gap-${index}`} className="px-1 text-ink-muted" aria-hidden>
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              className={cn(
                BUTTON,
                item === page ? 'bg-ink text-white' : 'text-ink hover:bg-stone',
              )}
              aria-label={words.page(item)}
              aria-current={item === page ? 'page' : undefined}
              onClick={() => onPageChange(item)}
            >
              {item}
            </button>
          ),
        )}
        <button
          type="button"
          className={cn(BUTTON, 'text-ink hover:bg-stone')}
          aria-label={words.next}
          disabled={page >= pageCount}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
        </button>
      </nav>
    </div>
  );
}
