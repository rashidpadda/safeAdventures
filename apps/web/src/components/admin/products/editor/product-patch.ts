import type { AdminProduct } from '../../catalog-types';
import { fromLines } from './list-text';
import type { ListKey, ListText } from './lists-card';

/** The body of `PATCH /v1/admin/catalog/products/:id`. */
export function toProductPatch(draft: AdminProduct, listText: ListText) {
  const list = (key: ListKey) => fromLines(listText[key].en, listText[key].ar);
  return {
    title: draft.title,
    summary: draft.summary,
    description: draft.description,
    slug: draft.slug,
    categorySlug: draft.categorySlug,
    status: draft.status,
    featured: draft.featured,
    order: draft.order,
    durationMinutes: draft.durationMinutes,
    badges: draft.badges,
    imageKey: draft.imageKey,
    highlights: list('highlights'),
    inclusions: list('inclusions'),
    exclusions: list('exclusions'),
    importantInfo: list('importantInfo'),
    ...(draft.vehicle ? { vehicle: draft.vehicle } : {}),
    variants: draft.variants.map((variant) => ({
      id: variant.id,
      name: variant.name,
      prices: variant.prices,
      capacity: variant.capacity,
      minPax: variant.minPax,
      maxPax: variant.maxPax,
      slots: variant.slots,
    })),
    addons: draft.addons,
  };
}
