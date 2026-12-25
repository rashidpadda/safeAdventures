import { formatMoney, type Product } from '@safeadventures/shared';
import { StatusPill } from '@/components/admin/ui/status-pill';
import { ExperiencePhoto } from '@/components/experience-photo';
import { Link } from '@/i18n/routing';
import { toursStrings as words } from './strings';

/** A tour with nothing to book has no price to show. */
function priceLineOf(tour: Product) {
  const packages = tour.variants.filter((variant) => variant.isActive).length;
  if (packages === 0) return words.noPackages;
  return words.fromPrice(formatMoney(tour.fromPriceMinor, 'AED', 'en'), packages);
}

export function TourList({ tours }: { tours: readonly Product[] }) {
  if (tours.length === 0) return <p className="text-sm text-ink-muted">{words.noneInGroup}</p>;
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
      {tours.map((tour) => (
        <li key={tour.id} className="flex items-center gap-3 p-3 sm:gap-4">
          <span className="relative block h-14 w-20 shrink-0 overflow-hidden rounded-xl bg-ink">
            <ExperiencePhoto kind={tour.imageKey} title="" sizes="80px" />
          </span>
          <span className="min-w-0 flex-1">
            <Link
              href={`/admin/products/${tour.id}`}
              className="flex min-h-11 items-center break-words text-sm font-bold hover:underline"
            >
              {tour.title.en}
            </Link>
            <span className="text-[13px] text-ink-muted">{priceLineOf(tour)}</span>
          </span>
          <StatusPill
            tone={tour.status === 'published' ? 'success' : 'neutral'}
            label={words.status[tour.status]}
          />
        </li>
      ))}
    </ul>
  );
}
