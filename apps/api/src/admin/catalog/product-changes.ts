/** What a change to a tour writes, including the fields that follow from it. Pure. */
import type { UpdateProductRequest } from '@safeadventures/shared';
import type { Product } from '../../schemas';

export type Change = Omit<UpdateProductRequest, 'updatedAt'>;

export interface Followers {
  categoryId?: string;
  cityId?: string;
  /** The group of the tour's service after the change. */
  group: string | null;
}

export function writeOf(change: Change, stored: Product, { group, ...ids }: Followers) {
  const { featured, vehicle, ...fields } = change;
  const isFeatured = featured ?? Boolean(stored.featuredGroup);
  const set: Partial<Product> = {
    ...(fields as Partial<Product>),
    ...ids,
    ...(fields.cancellation && {
      freeCancellation: fields.cancellation.kind === 'free_until_hours',
    }),
    // What the contract does not carry about a vehicle stays.
    ...(vehicle && { vehicle: { ...stored.vehicle, ...vehicle } as Product['vehicle'] }),
    ...(vehicle === null && { vehicle: null }),
    ...(isFeatured && group && { featuredGroup: group }),
  };
  return { set, unset: isFeatured ? [] : ['featuredGroup'] };
}

/** The values the changed fields held, to record beside them. */
export function previousOf(change: Change, stored: Product) {
  return Object.fromEntries(
    Object.keys(change).map((field) => [
      field,
      field === 'featured' ? Boolean(stored.featuredGroup) : stored[field as keyof Product],
    ]),
  );
}
