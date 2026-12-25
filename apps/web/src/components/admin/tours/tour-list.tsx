import { formatMoney, type Product } from '@safeadventures/shared';
import { StatusPill } from '@/components/admin/ui/status-pill';
import { ExperiencePhoto } from '@/components/experience-photo';
import { Link } from '@/i18n/routing';
import { cn } from '@/lib/cn';
import { toursStrings as words } from './strings';

/** A tour with nothing to book has no price to show. */
function priceLineOf(tour: Product) {
  const packages = tour.variants.filter((variant) => variant.isActive).length;
  if (packages === 0) return words.noPackages;
  return words.fromPrice(formatMoney(tour.fromPriceMinor, 'AED', 'en'), packages);
}

const statusOf = (tour: Product) => (
  <StatusPill
    tone={tour.status === 'published' ? 'success' : 'neutral'}
    label={words.status[tour.status]}
  />
);

export function TourList({
  tours,
  selectedId,
  isNarrow = false,
}: {
  tours: readonly Product[];
  /** The tour open beside the list. */
  selectedId?: string;
  /** In a side column: the status goes under the name, to leave it room. */
  isNarrow?: boolean;
}) {
  if (tours.length === 0) return <p className="text-sm text-ink-muted">{words.noneInGroup}</p>;
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
      {tours.map((tour) => (
        <li
          key={tour.id}
          className={cn(
            'flex items-center gap-3 p-3 first:rounded-t-2xl last:rounded-b-2xl',
            isNarrow ? null : 'sm:gap-4',
            tour.id === selectedId ? 'bg-peach' : null,
          )}
        >
          <span
            className={cn(
              'relative block h-14 shrink-0 overflow-hidden rounded-xl bg-ink',
              isNarrow ? 'w-14' : 'w-20',
            )}
          >
            <ExperiencePhoto kind={tour.imageKey} title="" sizes="80px" />
          </span>
          <span className="min-w-0 flex-1">
            <Link
              href={`/admin/products/${tour.id}`}
              aria-current={tour.id === selectedId ? 'page' : undefined}
              className="flex min-h-11 items-center break-words text-sm font-bold hover:underline"
            >
              {tour.title.en}
            </Link>
            <span className="text-[13px] text-ink-muted">{priceLineOf(tour)}</span>
            {isNarrow ? <span className="mt-1 block">{statusOf(tour)}</span> : null}
          </span>
          {isNarrow ? null : statusOf(tour)}
        </li>
      ))}
    </ul>
  );
}
