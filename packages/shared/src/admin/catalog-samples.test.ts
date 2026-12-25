/** Invented catalogue rows shared by the catalogue contract tests. */
const ID = '64b000000000000000000001';
const text = { en: 'Sample', ar: 'عينة' };

export const sampleRule = {
  updatedAt: '2027-01-01T10:00:00.000Z',
  id: ID,
  variantId: ID,
  paxType: 'adult',
  amountMinor: 14900,
  validFrom: '2027-01-01',
  validTo: '2027-01-31',
  daysOfWeek: [5, 6],
  leadDays: 7,
  priority: 5,
  isActive: true,
};

export const sampleVariant = {
  updatedAt: '2027-01-01T10:00:00.000Z',
  id: ID,
  slug: 'standard',
  name: text,
  kind: 'shared',
  minPax: 1,
  maxPax: 6,
  allowChild: true,
  allowInfant: true,
  slots: ['14:30'],
  capacity: 40,
  cutoffMinutes: 180,
  isActive: true,
  prices: [
    { paxType: 'adult', amountMinor: 12900 },
    { paxType: 'child', amountMinor: 9900 },
    { paxType: 'infant', amountMinor: 0 },
  ],
};

export const sampleAddon = {
  id: ID,
  slug: 'test-extra',
  name: text,
  priceMinor: 6000,
  perPax: true,
  maxQty: 4,
  isActive: true,
};

export const sampleCreate = {
  slug: 'test-safari',
  type: 'safari',
  categorySlug: 'desert-safaris',
  citySlug: 'dubai',
  title: text,
  summary: text,
  description: text,
  meetingPoint: { lat: 25.1865, lng: 55.2638, text },
  durationMinutes: 360,
  confirmationType: 'instant',
  cancellation: { kind: 'free_until_hours', hours: 24, summary: text },
  seoTitle: text,
  seoDescription: text,
  imageKey: 'dune-bashing',
};

export const sampleProduct = {
  ...sampleCreate,
  id: ID,
  updatedAt: '2027-01-01T10:00:00.000Z',
  status: 'hidden',
  order: 1,
  featured: false,
  highlights: [text],
  inclusions: [text],
  exclusions: [text],
  importantInfo: [text],
  itinerary: [{ title: text, body: text }],
  whatToBring: [text],
  faqs: [{ q: text, a: text }],
  pickupZones: [text],
  badges: ['bestseller'],
  currency: 'AED',
  fromPriceMinor: 12900,
  vehicle: null,
  variants: [{ ...sampleVariant, priceRules: [sampleRule] }],
  addons: [sampleAddon],
};

/** An update contract fed a version, so each case is judged on the change it is about. */
export function versioned<Output>(schema: {
  safeParse(value: unknown): { success: boolean; data?: Output };
}) {
  const at = '2027-01-01T10:00:00.000Z';
  return { safeParse: (change: object) => schema.safeParse({ updatedAt: at, ...change }) };
}
