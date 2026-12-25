/** The tours screens talk to this and never know whether the data is sample or real. */
import type {
  Addon,
  createAddonRequestSchema,
  createPriceRuleRequestSchema,
  createProductRequestSchema,
  createVariantRequestSchema,
  PriceRuleRecord,
  Product,
  ProductRefusal,
  UploadRefusal,
  ServiceOption,
  updateAddonRequestSchema,
  updatePriceRuleRequestSchema,
  updateProductRequestSchema,
  updateVariantRequestSchema,
  Variant,
  VariantRefusal,
  VersionRefusal,
} from '@safeadventures/shared';
import type { z } from 'zod';
import type { ClientResult } from '../client-result.ts';

export type CreateProductInput = z.input<typeof createProductRequestSchema>;
export type UpdateProductInput = z.input<typeof updateProductRequestSchema>;
export type CreateVariantInput = z.input<typeof createVariantRequestSchema>;
export type UpdateVariantInput = z.input<typeof updateVariantRequestSchema>;
export type CreateAddonInput = z.input<typeof createAddonRequestSchema>;
export type UpdateAddonInput = z.input<typeof updateAddonRequestSchema>;
export type CreatePriceRuleInput = z.input<typeof createPriceRuleRequestSchema>;
export type UpdatePriceRuleInput = z.input<typeof updatePriceRuleRequestSchema>;

type Saved<Data> = Promise<ClientResult<Data>>;

export interface TourRecordsClient {
  list(): Saved<Product[]>;
  listServices(): Saved<ServiceOption[]>;
  /** Stores a photo and gives the key to put on a tour. Check it with `uploadProblemOf` first. */
  uploadImage(file: File): Promise<ClientResult<{ imageKey: string }, UploadRefusal>>;
  get(productId: string): Saved<Product>;
  create(request: CreateProductInput): Promise<ClientResult<Product, ProductRefusal>>;
  update(
    productId: string,
    request: UpdateProductInput,
  ): Promise<ClientResult<Product, ProductRefusal>>;
  /** The copy is hidden. */
  duplicate(productId: string): Saved<Product>;
  remove(productId: string): Saved<{ ok: boolean }>;
}

/** Packages, extras and price rules. Nothing but a price rule is ever deleted. */
export interface TourOptionsClient {
  createVariant(productId: string, request: CreateVariantInput): Saved<Variant>;
  updateVariant(
    productId: string,
    variantId: string,
    request: UpdateVariantInput,
  ): Promise<ClientResult<Variant, VariantRefusal>>;
  createAddon(productId: string, request: CreateAddonInput): Saved<Addon>;
  updateAddon(productId: string, addonId: string, request: UpdateAddonInput): Saved<Addon>;
  createPriceRule(variantId: string, request: CreatePriceRuleInput): Saved<PriceRuleRecord>;
  updatePriceRule(
    variantId: string,
    ruleId: string,
    request: UpdatePriceRuleInput,
  ): Promise<ClientResult<PriceRuleRecord, VersionRefusal>>;
  deletePriceRule(variantId: string, ruleId: string): Saved<{ ok: boolean }>;
}

export type ToursClient = TourRecordsClient & TourOptionsClient;
