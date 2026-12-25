/** Packages and extras of the sample tours, and the whole mock client put together. */
import {
  createAddonRequestSchema,
  createVariantRequestSchema,
  hasEveryPrice,
  mergePrices,
  updateAddonRequestSchema,
  updateVariantRequestSchema,
  type Addon,
  type Product,
  type Variant,
  type VersionRefusal,
} from '@safeadventures/shared';
import { failed, refused, succeeded, type ClientResult } from '../client-result.ts';
import type { MockOptions } from '../mock-server.ts';
import type { TourOptionsClient, ToursClient } from './client.ts';
import { fromPriceOf } from './fixtures.ts';
import { priceRules } from './mock-rules.ts';
import { createTourStore, freeName, type TourStore } from './mock-store.ts';
import { nextVersion } from './next-version.ts';
import { tourRecords } from './mock.ts';

/** Unique among the tour's other packages or extras, as the database requires. */
function webNameOf(name: string, others: readonly { slug: string }[]) {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'option';
  return freeName(base, '', (slug) => others.some((other) => other.slug === slug));
}

type OptionsClient = Pick<
  TourOptionsClient,
  'createVariant' | 'updateVariant' | 'createAddon' | 'updateAddon'
>;

function packagesAndExtras({ server, nextId, copyOf }: TourStore): OptionsClient {
  /** Keeps what `work` makes of the tour, with its "from" price worked out again. */
  function onTour<Data>(
    productId: string,
    work: (tour: Product) => { row: Product; data: Data } | ClientResult<never, VersionRefusal>,
  ): ClientResult<Data, VersionRefusal> {
    const tour = server.visible().find((entry) => entry.id === productId);
    if (!tour) return failed('notFound');
    const result = work(tour);
    if ('ok' in result) return result;
    Object.assign(tour, result.row, { fromPriceMinor: fromPriceOf(result.row.variants) });
    return succeeded(copyOf(result.data));
  }

  return {
    createVariant: (productId, input) =>
      server.answer(() => {
        const request = createVariantRequestSchema.safeParse(input);
        if (!request.success) return failed('refused');
        const { name } = request.data;
        return onTour(productId, (tour) => {
          const slug = webNameOf(name.en, tour.variants);
          const prices = mergePrices(request.data.prices, undefined, request.data);
          const made = { id: nextId(), slug, isActive: true, updatedAt: nextVersion() };
          const variant: Variant = { ...request.data, prices, ...made };
          const variants = [...tour.variants, { ...variant, priceRules: [] }];
          return { row: { ...tour, variants }, data: variant };
        });
      }),
    updateVariant: (productId, variantId, input) =>
      server.answer(() => {
        const request = updateVariantRequestSchema.safeParse(input);
        if (!request.success) return failed('refused');
        return onTour(productId, (tour) => {
          const current = tour.variants.find((entry) => entry.id === variantId);
          if (!current) return failed('notFound');
          const { priceRules: rules, ...fields } = current;
          if (request.data.updatedAt !== fields.updatedAt) return refused('version_conflict');
          const updatedAt = nextVersion(fields.updatedAt);
          const saved = { ...fields, ...request.data, updatedAt };
          if (saved.maxPax < saved.minPax) return failed('refused');
          saved.prices = mergePrices(fields.prices, request.data.prices, saved);
          // Judged as merged, and only while on sale: taking it off sale is always possible.
          if (saved.isActive && !hasEveryPrice(saved)) return failed('refused');
          const next = { ...saved, priceRules: rules };
          const variants = tour.variants.map((entry) => (entry.id === variantId ? next : entry));
          const isLastPriced = fromPriceOf(tour.variants) > 0 && fromPriceOf(variants) === 0;
          if (isLastPriced && tour.status === 'published') return refused('no_priced_package');
          return { row: { ...tour, variants }, data: saved };
        });
      }),
    createAddon: (productId, input) =>
      server.answer(() => {
        const request = createAddonRequestSchema.safeParse(input);
        if (!request.success) return failed('refused');
        return onTour(productId, (tour) => {
          const slug = webNameOf(request.data.name.en, tour.addons);
          const addon: Addon = { ...request.data, id: nextId(), slug, isActive: true };
          return { row: { ...tour, addons: [...tour.addons, addon] }, data: addon };
        });
      }),
    updateAddon: (productId, addonId, input) =>
      server.answer(() => {
        const request = updateAddonRequestSchema.safeParse(input);
        if (!request.success) return failed('refused');
        return onTour(productId, (tour) => {
          const current = tour.addons.find((entry) => entry.id === addonId);
          if (!current) return failed('notFound');
          const next = { ...current, ...request.data };
          const addons = tour.addons.map((entry) => (entry.id === addonId ? next : entry));
          return { row: { ...tour, addons }, data: next };
        });
      }),
  };
}

export function createMockToursClient(options: MockOptions = {}): ToursClient {
  const store = createTourStore(options);
  return { ...tourRecords(store), ...packagesAndExtras(store), ...priceRules(store) };
}
