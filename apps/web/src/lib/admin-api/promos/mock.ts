/** The promo screens' data client on sample codes. Nothing is sent anywhere. */
import {
  createPromoRequestSchema,
  updatePromoRequestSchema,
  type Promo,
  type PromoRefusal,
} from '@safeadventures/shared';
import { failed, refused, succeeded } from '../client-result.ts';
import { createMockServer, type MockOptions } from '../mock-server.ts';
import type { PromosClient } from './client.ts';
import { createPromoFixtures, createStatsFixture } from './fixtures.ts';

export function createMockPromosClient(options: MockOptions = {}): PromosClient {
  const promos = createPromoFixtures();
  const server = createMockServer(promos, options);
  let lastId = 97000;

  return {
    list: () => server.answer(() => succeeded(structuredClone([...server.visible()]))),
    stats: () => server.answer(() => succeeded(createStatsFixture())),
    create: (input) =>
      server.answer(() => {
        const request = createPromoRequestSchema.safeParse(input);
        if (!request.success) return failed('refused');
        if (promos.some((promo) => promo.code === request.data.code)) return refused('code_taken');
        const id = (lastId += 1).toString(16).padStart(24, '0');
        const updatedAt = new Date().toISOString();
        const added: Promo = { ...request.data, id, usedCount: 0, isActive: true, updatedAt };
        promos.push(added);
        return succeeded(structuredClone(added));
      }),
    update: (id, input) =>
      server.answer(() => {
        const request = updatePromoRequestSchema.safeParse(input);
        if (!request.success) return failed('refused');
        return server.onRow<Promo, PromoRefusal>(id, (current) => {
          if (request.data.updatedAt !== current.updatedAt) {
            return { refused: 'version_conflict' as const };
          }
          const next = Object.fromEntries(
            Object.entries({ ...current, ...request.data }).filter(([, value]) => value !== null),
          ) as Promo;
          // Null is a value here: any number of uses per guest.
          if (request.data.perGuestLimit === null) next.perGuestLimit = null;
          else next.perGuestLimit ??= current.perGuestLimit;
          // Later than the one read, even within one millisecond.
          next.updatedAt = new Date(
            Math.max(Date.now(), Date.parse(current.updatedAt) + 1),
          ).toISOString();
          if (next.usageLimit < current.usedCount) return { refused: 'limit_below_used' as const };
          return { row: next, data: structuredClone(next) };
        });
      }),
  };
}
