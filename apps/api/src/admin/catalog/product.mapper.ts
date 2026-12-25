/** A stored tour as the contract sends it: nothing extra, nothing missing. */
import { Logger } from '@nestjs/common';
import {
  PRICE_PAX_TYPES,
  PRODUCT_BADGES,
  PRODUCT_STATUSES,
  PRODUCT_TYPES,
  VARIANT_KINDS,
  type Product,
  type Variant,
} from '@safeadventures/shared';
import { storedValue } from '../platform/stored-value';
import type { StoredTour } from './product.repository';

const logger = new Logger('ProductMapper');
const CANCELLATION_KINDS = ['free_until_hours', 'partial', 'non_refundable'] as const;

interface Text {
  en?: string;
  ar?: string;
}

const text = (value: Text | undefined) => ({ en: value?.en ?? '', ar: value?.ar ?? '' });
const texts = (rows: Text[] | undefined) => (rows ?? []).map(text);

/** A missing figure is shown as the 0 the refund rules read it as, and reported. */
function cancellationOf({ slug, cancellation }: StoredTour['product']): Product['cancellation'] {
  const kind = storedValue(CANCELLATION_KINDS, cancellation.kind, 'cancellation kind');
  const summary = text(cancellation.summary);
  if (kind === 'non_refundable') return { kind, summary };
  const isMissing =
    cancellation.hours === undefined || (kind === 'partial' && cancellation.percent === undefined);
  if (isMissing) logger.warn(`Tour ${slug} has an incomplete cancellation policy`);
  const hours = cancellation.hours ?? 0;
  if (kind !== 'partial') return { kind, hours, summary };
  return { kind, hours, percent: cancellation.percent ?? 0, summary };
}

type StoredVariant = StoredTour['variants'][number];
type StoredAddon = Omit<StoredTour['addons'][number], 'updatedAt'>;
type Rule = Product['variants'][number]['priceRules'][number];

interface StoredPriceRule {
  id?: string;
  updatedAt?: Date;
  paxType: string;
  amountMinor?: number;
  percent?: number;
  validFrom?: string;
  validTo?: string;
  daysOfWeek?: number[];
  leadDays?: number;
  priority: number;
  isActive?: boolean;
}

function ruleOf(rule: StoredPriceRule, variant: StoredVariant): Rule {
  const { amountMinor, percent, validFrom, validTo, daysOfWeek, leadDays } = rule;
  return {
    id: rule.id ?? '',
    variantId: String(variant._id),
    updatedAt: (rule.updatedAt ?? variant.updatedAt).toISOString(),
    paxType: storedValue(PRICE_PAX_TYPES, rule.paxType, 'guest type'),
    priority: rule.priority,
    isActive: rule.isActive ?? true,
    ...(amountMinor !== undefined && { amountMinor }),
    ...(percent !== undefined && { percent }),
    ...(validFrom && { validFrom }),
    ...(validTo && { validTo }),
    ...(daysOfWeek && { daysOfWeek }),
    ...(leadDays !== undefined && { leadDays }),
  };
}

export function toVariantWithRules(variant: StoredVariant): Product['variants'][number] {
  const rules = variant.priceRules as StoredPriceRule[];
  return {
    id: String(variant._id),
    slug: variant.slug,
    name: text(variant.name),
    kind: storedValue(VARIANT_KINDS, variant.kind, 'package kind'),
    minPax: variant.minPax,
    maxPax: variant.maxPax,
    allowChild: variant.allowChild,
    allowInfant: variant.allowInfant,
    slots: variant.slots,
    capacity: variant.capacity,
    cutoffMinutes: variant.cutoffMinutes,
    isActive: variant.isActive ?? true,
    updatedAt: variant.updatedAt.toISOString(),
    prices: rules
      .filter((rule) => rule.priority === 0)
      .map((rule) => ({
        paxType: storedValue(PRICE_PAX_TYPES, rule.paxType, 'guest type'),
        amountMinor: rule.amountMinor ?? 0,
      })),
    priceRules: rules.filter((rule) => rule.priority > 0).map((rule) => ruleOf(rule, variant)),
  };
}

/** A package as its own routes answer: the rules have routes of their own. */
export function toVariant(variant: StoredVariant): Variant {
  const fields: Variant & { priceRules?: unknown } = toVariantWithRules(variant);
  delete fields.priceRules;
  return fields;
}

export function toAddon(addon: StoredAddon): Product['addons'][number] {
  return {
    id: String(addon._id),
    slug: addon.slug,
    name: text(addon.name),
    priceMinor: addon.priceMinor,
    perPax: addon.perPax,
    maxQty: addon.maxQty,
    isActive: addon.isActive ?? true,
  };
}

const vehicleOf = (vehicle: StoredTour['product']['vehicle']): Product['vehicle'] =>
  vehicle
    ? {
        model: text(vehicle.model),
        className: text(vehicle.className),
        seats: vehicle.seats,
        luggage: vehicle.luggage,
      }
    : null;

/** The tour's own texts, lists and figures. */
function contentOf(product: StoredTour['product']) {
  const { meetingPoint } = product;
  return {
    title: text(product.title),
    summary: text(product.summary),
    description: text(product.description),
    meetingPoint: { lat: meetingPoint.lat, lng: meetingPoint.lng, text: text(meetingPoint.text) },
    highlights: texts(product.highlights),
    inclusions: texts(product.inclusions),
    exclusions: texts(product.exclusions),
    importantInfo: texts(product.importantInfo),
    whatToBring: texts(product.whatToBring),
    pickupZones: texts(product.pickupZones),
    itinerary: (product.itinerary ?? []).map(({ title, body }) => ({
      title: text(title),
      body: text(body),
    })),
    faqs: (product.faqs ?? []).map(({ q, a }) => ({ q: text(q), a: text(a) })),
    seoTitle: text(product.seoTitle),
    seoDescription: text(product.seoDescription),
    cancellation: cancellationOf(product),
    vehicle: vehicleOf(product.vehicle),
  };
}

export function toProduct({ product, variants, addons }: StoredTour): Product {
  return {
    ...contentOf(product),
    id: String(product._id),
    updatedAt: product.updatedAt.toISOString(),
    slug: product.slug,
    type: storedValue(PRODUCT_TYPES, product.type, 'tour type'),
    status: storedValue(PRODUCT_STATUSES, product.status, 'tour status'),
    order: product.order,
    featured: Boolean(product.featuredGroup),
    categorySlug: product.categorySlug,
    citySlug: product.citySlug,
    durationMinutes: product.durationMinutes,
    confirmationType: storedValue(
      ['instant', 'on_request'] as const,
      product.confirmationType,
      'confirmation type',
    ),
    badges: PRODUCT_BADGES.filter((badge) => product.badges.includes(badge)),
    imageKey: product.imageKey,
    currency: 'AED',
    fromPriceMinor: product.fromPriceMinor,
    variants: variants.map(toVariantWithRules),
    addons: addons.map(toAddon),
  };
}
