// Shared mocked /v1/cart payload for e2e specs that run without the API.

/** A two-trip cart in the shape /v1/cart returns, so the layout can be checked without the API. */
export function cartPayload(promo: string | null) {
  const line = (id: string, slug: string, title: string, adults: number, child: number) => ({
    id,
    productId: `p-${id}`,
    variantId: `v-${id}`,
    date: '2027-01-09',
    slot: '14:30',
    pax: { adult: adults, child, infant: 0 },
    addons: [],
    title: { en: title, ar: `${title} (ar)` },
    variantName: { en: 'Shared 4x4 seat', ar: 'مقعد مشترك' },
    productSlug: slug,
    categorySlug: 'desert-safaris',
    imageKey: 'dune-bashing',
    quote: {
      ok: true,
      errors: [],
      subtotalMinor: 12900 * adults + 9900 * child,
      lines: [
        { code: 'adult', qty: adults, unitMinor: 12900, totalMinor: 12900 * adults },
        ...(child
          ? [{ code: 'child', qty: child, unitMinor: 9900, totalMinor: 9900 * child }]
          : []),
      ],
    },
    availability: { bookable: true },
  });
  const items = [
    line('1', 'classic-evening-safari', 'Evening Safari', 2, 1),
    line('2', 'private-majlis-camp', 'Camp Evening', 2, 0),
  ];
  const subtotal = items.reduce((sum, item) => sum + item.quote.subtotalMinor, 0);
  const discount = promo === 'WELCOME10' ? Math.round(subtotal / 10) : 0;
  // ZERO is accepted but earns nothing (a minimum spend is not reached).
  const accepted = promo === 'WELCOME10' || promo === 'ZERO';
  const total = subtotal - discount;
  return {
    id: 'c1',
    currency: 'AED',
    promoCode: accepted ? promo : null,
    items,
    totals: {
      subtotalMinor: subtotal,
      discountMinor: discount,
      taxMinor: total - Math.round((total * 10000) / 10500),
      totalMinor: total,
    },
  };
}
