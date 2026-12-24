/** The tours held in memory that both halves of the mock client work on. */
import type { Product } from '@safeadventures/shared';
import { createMockServer, type MockOptions } from '../mock-server.ts';
import { createTourFixtures } from './fixtures.ts';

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
  return { tours, server, nextId, isSlugTaken, copyOf, find };
}

export type TourStore = ReturnType<typeof createTourStore>;
