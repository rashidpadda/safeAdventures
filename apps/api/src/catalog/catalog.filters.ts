export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface CatalogQuery {
  categoryId?: string;
  cityId?: string;
  minPrice?: number;
  maxPrice?: number;
  q?: string;
  instant?: boolean;
  freeCancellation?: boolean;
  featuredGroup?: string;
}

export function catalogFilter(query: CatalogQuery): Record<string, unknown> {
  const filter: Record<string, unknown> = { status: 'published', deletedAt: null };
  if (query.categoryId) filter.categoryId = query.categoryId;
  if (query.cityId) filter.cityId = query.cityId;
  if (query.instant) filter.confirmationType = 'instant';
  if (query.freeCancellation) filter.freeCancellation = true;
  if (query.featuredGroup) filter.featuredGroup = query.featuredGroup;
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    const range: Record<string, number> = {};
    if (query.minPrice !== undefined) range.$gte = query.minPrice;
    if (query.maxPrice !== undefined) range.$lte = query.maxPrice;
    filter.fromPriceMinor = range;
  }
  if (query.q) {
    const pattern = escapeRegex(query.q);
    filter.$or = [
      { 'title.en': { $regex: pattern, $options: 'i' } },
      { 'title.ar': { $regex: pattern, $options: 'i' } },
    ];
  }
  return filter;
}
