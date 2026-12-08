import { catalogFilter, escapeRegex } from './catalog.filters';

describe('catalog filters', () => {
  it('escapes regex metacharacters in search', () => {
    expect(escapeRegex('dune (vip)')).toBe('dune \\(vip\\)');
    expect(catalogFilter({ q: 'a.b' }).$or).toEqual([
      { 'title.en': { $regex: 'a\\.b', $options: 'i' } },
      { 'title.ar': { $regex: 'a\\.b', $options: 'i' } },
    ]);
  });

  it('builds a price range and never includes unpublished products', () => {
    const filter = catalogFilter({
      minPrice: 10000,
      maxPrice: 30000,
      instant: true,
      freeCancellation: true,
    });
    expect(filter.status).toBe('published');
    expect(filter.fromPriceMinor).toEqual({ $gte: 10000, $lte: 30000 });
    expect(filter.confirmationType).toBe('instant');
    expect(filter.freeCancellation).toBe(true);
  });
});
