/** The tours held in memory that both halves of the mock client work on. */
import type { Product } from '@safeadventures/shared';
import { createMockServer, type MockOptions } from '../mock-server.ts';
import { createTourFixtures } from './fixtures.ts';
import { nextVersion } from './next-version.ts';

/** The contract's limits for a tour's web address and name. */
const SLUG_LENGTH = 80;
const TITLE_LENGTH = 200;

/** `base` plus `suffix`, or plus `suffix-2`, `-3`… until it is free, cut to fit `length`. */
export function freeName(
  base: string,
  suffix: string,
  isTaken: (name: string) => boolean,
  length = SLUG_LENGTH,
): string {
  for (let number = 1; ; number += 1) {
    const end = number === 1 ? suffix : `${suffix}-${number}`;
    const name = `${base.slice(0, length - end.length).replace(/-+$/, '')}${end}`;
    if (!isTaken(name)) return name;
  }
}

/** A name with its ending, shortening the name when both do not fit. */
export const titled = (name: string, ending: string) =>
  `${name.slice(0, TITLE_LENGTH - ending.length).trimEnd()}${ending}`;

export function createTourStore(options: MockOptions) {
  const tours = createTourFixtures();
  let lastId = 70000;
  const nextId = () => (lastId += 1).toString(16).padStart(24, '0');
  const isSlugTaken = (slug: string, ownId?: string) =>
    tours.some((tour) => tour.slug === slug && tour.id !== ownId);
  /** Callers get copies, so nothing they do changes the store. */
  const copyOf = <Data>(data: Data): Data => structuredClone(data);
  const find = (productId: string): Product | undefined =>
    server.visible().find((tour) => tour.id === productId);
  const server = createMockServer(tours, options);
  /** What a second editor would do: one more highlight, and a new version. */
  const editElsewhere = (productId: string) => {
    const tour = find(productId);
    if (!tour) return;
    tour.highlights = [...tour.highlights, { en: 'Added by someone else', ar: '' }];
    tour.updatedAt = nextVersion(tour.updatedAt);
  };
  return { tours, server, nextId, isSlugTaken, copyOf, find, editElsewhere };
}

export type TourStore = ReturnType<typeof createTourStore>;
