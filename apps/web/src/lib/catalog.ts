import { apiUrl } from './api-url';
import { serverRenderHeaders } from './visitor-headers';
import {
  cardVehicle,
  categoryBySlug,
  cityBySlug,
  hasHotelPickup,
  productFromPrice,
  seedCategories,
  seedCities,
  seedPosts,
  seedProducts,
  type CardVehicle,
  type SafariCardInfo,
  type SeedProduct,
} from '@safeadventures/shared';

export interface Card {
  id: string;
  slug: string;
  bookable: boolean;
  type: string;
  title: { en: string; ar: string };
  summary: { en: string; ar: string };
  categorySlug: string;
  categoryName: { en: string; ar: string };
  citySlug: string;
  cityName: { en: string; ar: string };
  badges: string[];
  durationMinutes: number;
  fromPriceMinor: number;
  currencyBase: 'AED';
  ratingAvg: number;
  ratingCount: number;
  imageKey: string;
  confirmationType: SeedProduct['confirmationType'];
  freeCancellation: boolean;
  /** From the catalog's pickup zones; absent only from an API older than this field. */
  hotelPickup?: boolean;
  featuredGroup?: SeedProduct['featuredGroup'];
  vehicle?: CardVehicle | null;
  safari?: SafariCardInfo | null;
  kinds: string[];
}

export type Detail = Card &
  Omit<
    SeedProduct,
    'variants' | 'addons' | 'categorySlug' | 'citySlug' | 'order' | 'type' | 'vehicle' | 'safari'
  > & {
    variants: {
      id: string;
      slug: string;
      name: { en: string; ar: string };
      kind: string;
      minPax: number;
      maxPax: number;
      allowChild: boolean;
      allowInfant: boolean;
      ageRules: SeedProduct['variants'][number]['ageRules'];
      slots: string[];
      fromPriceMinor: number;
    }[];
    addons: {
      id: string;
      name: { en: string; ar: string };
      priceMinor: number;
      perPax: boolean;
      maxQty: number;
    }[];
    related: Card[];
  };

function cardFromSeed(product: SeedProduct): Card {
  return {
    id: product.slug,
    slug: product.slug,
    bookable: false,
    type: product.type,
    title: product.title,
    summary: product.summary,
    categorySlug: product.categorySlug,
    categoryName: categoryBySlug(product.categorySlug)?.name ?? product.title,
    citySlug: product.citySlug,
    cityName: cityBySlug(product.citySlug)?.name ?? product.title,
    badges: product.badges,
    durationMinutes: product.durationMinutes,
    fromPriceMinor: productFromPrice(product),
    currencyBase: 'AED',
    ratingAvg: product.ratingAvg,
    ratingCount: product.ratingCount,
    imageKey: product.imageKey,
    confirmationType: product.confirmationType,
    freeCancellation: product.cancellation.kind === 'free_until_hours',
    hotelPickup: hasHotelPickup(product.pickupZones),
    featuredGroup: product.featuredGroup,
    vehicle: cardVehicle(product.vehicle, product.variants, product.addons),
    safari: product.safari ?? null,
    kinds: [...new Set(product.variants.map((variant) => variant.kind))],
  };
}

export function sampleCards(): Card[] {
  return seedProducts.map(cardFromSeed);
}

export function sampleDetail(slug: string): Detail | null {
  const product = seedProducts.find((item) => item.slug === slug);
  if (!product) return null;
  const card = cardFromSeed(product);
  return {
    ...card,
    description: product.description,
    highlights: product.highlights,
    itinerary: product.itinerary,
    inclusions: product.inclusions,
    exclusions: product.exclusions,
    whatToBring: product.whatToBring,
    importantInfo: product.importantInfo,
    safetyStandards: product.safetyStandards,
    meetingPoint: product.meetingPoint,
    pickupZones: product.pickupZones,
    languages: product.languages,
    cancellation: product.cancellation,
    faqs: product.faqs,
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
    variants: product.variants.map((variant) => ({
      id: variant.slug,
      slug: variant.slug,
      name: variant.name,
      kind: variant.kind,
      minPax: variant.minPax,
      maxPax: variant.maxPax,
      allowChild: variant.allowChild,
      allowInfant: variant.allowInfant,
      ageRules: variant.ageRules,
      slots: variant.slots,
      fromPriceMinor:
        variant.priceRules.find(
          (rule) => rule.priority === 0 && (rule.paxType === 'adult' || rule.paxType === 'vehicle'),
        )?.amountMinor ?? 0,
    })),
    addons: product.addons.map((addon) => ({
      id: addon.slug,
      name: addon.name,
      priceMinor: addon.priceMinor,
      perPax: addon.perPax,
      maxQty: addon.maxQty,
    })),
    related: sampleCards()
      .filter((item) => item.categorySlug === product.categorySlug && item.slug !== product.slug)
      .slice(0, 3),
  };
}

export function sampleCategories() {
  return seedCategories.map((category) => ({ ...category, id: category.slug }));
}

export function sampleCities() {
  return seedCities.map((city) => ({ ...city, id: city.slug }));
}

export function samplePosts() {
  return seedPosts;
}

export async function apiGet<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(apiUrl(path), {
      headers: serverRenderHeaders(process.env.PROXY_SHARED_SECRET),
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}
