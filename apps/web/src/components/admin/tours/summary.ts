/** How the tour list groups and counts. Pure, so it is tested without React. */
import type { Product } from '@safeadventures/shared';
import { toursStrings } from './strings.ts';

export const TOUR_GROUPS = ['safaris', 'experiences'] as const;
export type TourGroup = (typeof TOUR_GROUPS)[number];

export function groupOf(tour: Pick<Product, 'type'>): TourGroup {
  return tour.type === 'safari' ? 'safaris' : 'experiences';
}

export function toursIn(tours: readonly Product[], group: TourGroup): Product[] {
  return tours.filter((tour) => groupOf(tour) === group).sort((a, b) => a.order - b.order);
}

export function liveSummaryOf(tours: readonly Product[]): string {
  const live = tours.filter((tour) => tour.status === 'published');
  return toursStrings.liveSummary(
    toursIn(live, 'safaris').length,
    toursIn(live, 'experiences').length,
  );
}
