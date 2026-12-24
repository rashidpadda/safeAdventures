import { formatMoney, type Product } from '@safeadventures/shared';
import { StatusPill } from '@/components/admin/ui/status-pill';
import { ExperiencePhoto } from '@/components/experience-photo';
import { toursStrings as words } from './strings';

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
            <span className="block break-words text-sm font-bold">{tour.title.en}</span>
            <span className="text-[13px] text-ink-muted">
              {words.fromPrice(
                formatMoney(tour.fromPriceMinor, 'AED', 'en'),
                tour.variants.filter((variant) => variant.isActive).length,
              )}
            </span>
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
