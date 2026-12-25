/**
 * Invented tours for the mock tours client. The first two have the ids and names the sample
 * bookings use, so filtering bookings by tour finds them.
 */
import {
  variantBasePrice,
  type Product,
  type ServiceOption,
  type Variant,
} from '@safeadventures/shared';

const hex = (value: number) => value.toString(16).padStart(24, '0');
const text = (en: string, ar = '') => ({ en, ar });

interface Seed {
  id: number;
  title: string;
  type?: Product['type'];
  status?: Product['status'];
  adultMinor: number;
  packages?: string[];
  isArabicMissing?: boolean;
  service?: string;
}

export const SAMPLE_SERVICES: ServiceOption[] = [
  { slug: 'desert-safaris', name: text('Desert safaris') },
  { slug: 'city-tours', name: text('City tours') },
];

const SEEDS: Seed[] = [
  { id: 9000, title: 'Test Evening Safari', adultMinor: 12900, packages: ['Standard', 'Private'] },
  { id: 9001, title: 'Test Balloon Flight', type: 'tour', adultMinor: 99500 },
  { id: 9002, title: 'Test Morning Safari', adultMinor: 54900 },
  { id: 9003, title: 'Test Overnight Safari', adultMinor: 39900, isArabicMissing: true },
  {
    id: 9004,
    title: 'Test Hidden City Tour',
    type: 'tour',
    status: 'hidden',
    adultMinor: 100,
    service: 'city-tours',
  },
];

/** When every sample record was last changed, as far as anyone can tell. */
const SAMPLE_VERSION = '2027-01-01T08:00:00.000Z';

function variantOf(seed: Seed, name: string, position: number): Product['variants'][number] {
  const isPrivate = name === 'Private';
  const variant: Variant = {
    id: hex(seed.id * 10 + position),
    updatedAt: SAMPLE_VERSION,
    slug: name.toLowerCase(),
    name: text(name),
    kind: isPrivate ? 'private' : 'shared',
    minPax: 1,
    maxPax: 6,
    allowChild: true,
    allowInfant: true,
    slots: ['14:30'],
    capacity: isPrivate ? 6 : 40,
    cutoffMinutes: 180,
    isActive: true,
    prices: isPrivate
      ? [{ paxType: 'vehicle', amountMinor: seed.adultMinor * (position + 1) }]
      : [
          { paxType: 'adult', amountMinor: seed.adultMinor * (position + 1) },
          { paxType: 'child', amountMinor: Math.round(seed.adultMinor * 0.75) },
          { paxType: 'infant', amountMinor: 0 },
        ],
  };
  return { ...variant, priceRules: [] };
}

/** The same "from" price the storefront shows: the lowest base price of the packages. */
export function fromPriceOf(variants: readonly Variant[]): number {
  const bases = variants
    .filter((variant) => variant.isActive)
    .map((variant) =>
      variantBasePrice({ priceRules: variant.prices.map((price) => ({ ...price, priority: 0 })) }),
    )
    .filter((amountMinor) => amountMinor > 0);
  return bases.length ? Math.min(...bases) : 0;
}

function productOf(seed: Seed, position: number): Product {
  const slug = seed.title.toLowerCase().replaceAll(' ', '-');
  const arabic = seed.isArabicMissing ? '' : 'نص تجريبي';
  const both = (en: string) => text(en, arabic);
  const variants = (seed.packages ?? ['Standard']).map((name, index) =>
    variantOf(seed, name, index),
  );
  return {
    id: hex(seed.id),
    updatedAt: SAMPLE_VERSION,
    slug,
    type: seed.type ?? 'safari',
    status: seed.status ?? 'published',
    order: position + 1,
    categorySlug: seed.service ?? 'desert-safaris',
    citySlug: 'dubai',
    title: both(seed.title),
    summary: both('Sample summary.'),
    description: both('Sample description.'),
    meetingPoint: { lat: 25.2, lng: 55.27, text: both('Sample meeting point') },
    durationMinutes: 360,
    confirmationType: 'instant',
    cancellation: { kind: 'free_until_hours', hours: 24, summary: both('Sample policy.') },
    seoTitle: both(seed.title),
    seoDescription: both('Sample search description.'),
    imageKey: 'dune-bashing',
    featured: position === 0,
    highlights: [both('Sample highlight')],
    inclusions: [both('Sample inclusion')],
    exclusions: [both('Sample exclusion')],
    importantInfo: [both('Sample advice')],
    whatToBring: [both('Sample item')],
    pickupZones: [both('Sample zone')],
    itinerary: [{ title: both('Sample stop'), body: both('Sample detail.') }],
    faqs: [{ q: both('Sample question?'), a: both('Sample answer.') }],
    badges: position === 0 ? ['bestseller'] : [],
    vehicle: null,
    currency: 'AED',
    fromPriceMinor: fromPriceOf(variants),
    variants,
    addons:
      position === 0
        ? [
            {
              id: hex(8000),
              slug: 'test-quad-bike',
              name: text('Test quad bike'),
              priceMinor: 15000,
              perPax: false,
              maxQty: 4,
              isActive: true,
            },
          ]
        : [],
  };
}

/** A fresh set each call, so changes made through one client never leak into another. */
export function createTourFixtures(): Product[] {
  return SEEDS.map(productOf);
}
