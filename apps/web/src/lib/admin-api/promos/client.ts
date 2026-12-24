/** The promo screens talk to this and never know whether the data is sample or real. */
import type {
  createPromoRequestSchema,
  Promo,
  PromoRefusal,
  PromoStats,
  updatePromoRequestSchema,
} from '@safeadventures/shared';
import type { z } from 'zod';
import type { ClientResult } from '../client-result.ts';

export type CreatePromoInput = z.input<typeof createPromoRequestSchema>;
export type UpdatePromoInput = z.input<typeof updatePromoRequestSchema>;

export interface PromosClient {
  list(): Promise<ClientResult<Promo[]>>;
  stats(days: number): Promise<ClientResult<PromoStats>>;
  create(request: CreatePromoInput): Promise<ClientResult<Promo, PromoRefusal>>;
  /** Editing or pausing a code never changes past orders. */
  update(id: string, request: UpdatePromoInput): Promise<ClientResult<Promo, PromoRefusal>>;
}
