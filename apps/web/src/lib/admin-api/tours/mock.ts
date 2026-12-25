/** Creating, changing, copying and removing sample tours, the way the API does it. */
import {
  createProductRequestSchema,
  updateProductRequestSchema,
  type CreateProductRequest,
  type Product,
  type ProductRefusal,
} from '@safeadventures/shared';
import { failed, refused, succeeded } from '../client-result.ts';
import type { MockOptions } from '../mock-server.ts';
import type { TourRecordsClient } from './client.ts';
import { SAMPLE_SERVICES } from './fixtures.ts';
import { createTourStore, freeName, titled, type TourStore } from './mock-store.ts';
import { nextVersion } from './next-version.ts';

const slugTaken = () => refused('slug_taken' as const);

function newTour(request: CreateProductRequest, id: string, order: number): Product {
  return {
    ...request,
    id,
    order,
    updatedAt: nextVersion(),
    status: 'hidden',
    featured: false,
    highlights: [],
    inclusions: [],
    exclusions: [],
    importantInfo: [],
    whatToBring: [],
    pickupZones: [],
    itinerary: [],
    faqs: [],
    badges: [],
    vehicle: null,
    currency: 'AED',
    fromPriceMinor: 0,
    variants: [],
    addons: [],
  };
}

/** A hidden copy placed after its source, with its own web address and ids. */
function copiedTour(source: Product, { nextId, isSlugTaken, copyOf }: TourStore): Product {
  const slug = freeName(source.slug, '-copy', isSlugTaken);
  const copy = copyOf(source);
  const variants = copy.variants.map((variant) => {
    const id = nextId();
    const priceRules = variant.priceRules.map((rule) => ({
      ...rule,
      id: nextId(),
      variantId: id,
    }));
    return { ...variant, id, priceRules, updatedAt: nextVersion() };
  });
  const { en, ar } = copy.title;
  return {
    ...copy,
    id: nextId(),
    updatedAt: nextVersion(),
    slug,
    status: 'hidden',
    order: source.order + 1,
    title: { en: titled(en, ' (copy)'), ar: ar ? titled(ar, ' (نسخة)') : '' },
    variants,
    addons: copy.addons.map((addon) => ({ ...addon, id: nextId() })),
  };
}

export function tourRecords(store: TourStore): TourRecordsClient {
  const { tours, server, copyOf, find, nextId, isSlugTaken } = store;
  const keep = (tour: Product) => {
    tours.push(tour);
    tours.sort((left, right) => left.order - right.order);
    return succeeded(copyOf(tour));
  };
  return {
    list: () => server.answer(() => succeeded(copyOf([...server.visible()]))),
    listServices: () => server.answer(() => succeeded(copyOf(SAMPLE_SERVICES))),
    // Nothing here can hold a file, and showing another photo as the upload would mislead.
    uploadImage: () => server.answer(() => refused('upload_unavailable' as const)),
    get: (productId) =>
      server.answer(() => {
        const tour = find(productId);
        return tour ? succeeded(copyOf(tour)) : failed('notFound');
      }),
    create: (input) =>
      server.answer(() => {
        const request = createProductRequestSchema.safeParse(input);
        if (!request.success) return failed('refused');
        if (isSlugTaken(request.data.slug)) return slugTaken();
        const last = Math.max(0, ...tours.map((tour) => tour.order));
        return keep(newTour(request.data, nextId(), last + 1));
      }),
    update: (productId, input) =>
      server.answer(() => {
        const request = updateProductRequestSchema.safeParse(input);
        if (!request.success) return failed('refused');
        const { slug } = request.data;
        if (slug && isSlugTaken(slug, productId)) return slugTaken();
        if (server.isEditedElsewhere()) store.editElsewhere(productId);
        return server.onRow<Product, ProductRefusal>(productId, (tour) => {
          if (request.data.updatedAt !== tour.updatedAt) return { refused: 'version_conflict' };
          const isPublishing = request.data.status === 'published' && tour.status !== 'published';
          if (isPublishing && tour.fromPriceMinor === 0) return { refused: 'no_priced_package' };
          const updatedAt = nextVersion(tour.updatedAt);
          const changed = { ...tour, ...request.data, updatedAt };
          return { row: changed, data: copyOf(changed) };
        });
      }),
    duplicate: (productId) =>
      server.answer(() => {
        const source = find(productId);
        return source ? keep(copiedTour(source, store)) : failed('notFound');
      }),
    remove: (productId) =>
      server.answer(() => {
        if (!find(productId)) return failed('notFound');
        tours.splice(
          tours.findIndex((tour) => tour.id === productId),
          1,
        );
        return succeeded({ ok: true });
      }),
  };
}

export const createMockTourRecords = (options: MockOptions = {}) =>
  tourRecords(createTourStore(options));
