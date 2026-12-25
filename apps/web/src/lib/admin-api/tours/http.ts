/** The tours client over the API: `/v1/admin/catalog`. */
import {
  addonSchema,
  deletePriceRuleResponseSchema,
  deleteProductResponseSchema,
  priceRuleSchema,
  PRODUCT_REFUSALS,
  productListSchema,
  productSchema,
  serviceOptionListSchema,
  uploadResponseSchema,
  VARIANT_REFUSALS,
  variantSchema,
  VERSION_REFUSALS,
} from '@safeadventures/shared';
import { succeeded } from '../client-result.ts';
import { httpRequest } from '../http-request.ts';
import type { TourOptionsClient, TourRecordsClient, ToursClient } from './client.ts';

const CATALOG = '/v1/admin/catalog';

const tourPath = (productId: string, rest = '') =>
  `${CATALOG}/products/${encodeURIComponent(productId)}${rest}`;
const rulePath = (variantId: string, rest = '') =>
  `${CATALOG}/variants/${encodeURIComponent(variantId)}/price-rules${rest}`;
const segment = (value: string) => `/${encodeURIComponent(value)}`;

/** In chunks: spreading a whole photo into one call would overflow the stack. */
async function dataUrlOf(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }
  return `data:${file.type};base64,${btoa(binary)}`;
}

function records(): TourRecordsClient {
  return {
    list: () => httpRequest(`${CATALOG}/products`, productListSchema),
    listServices: () => httpRequest(`${CATALOG}/services`, serviceOptionListSchema),
    async uploadImage(file) {
      const body = { name: file.name.slice(0, 120), dataUrl: await dataUrlOf(file) };
      const options = { method: 'POST' as const, body };
      const result = await httpRequest('/v1/admin/assets', uploadResponseSchema, options);
      return result.ok ? succeeded({ imageKey: result.data.url }) : result;
    },
    get: (productId) => httpRequest(tourPath(productId), productSchema),
    create: (body) =>
      httpRequest(`${CATALOG}/products`, productSchema, {
        method: 'POST',
        body,
        reasons: PRODUCT_REFUSALS,
      }),
    update: (productId, body) =>
      httpRequest(tourPath(productId), productSchema, {
        method: 'PATCH',
        body,
        reasons: PRODUCT_REFUSALS,
      }),
    duplicate: (productId) =>
      httpRequest(tourPath(productId, '/duplicate'), productSchema, { method: 'POST' }),
    remove: (productId) =>
      httpRequest(tourPath(productId), deleteProductResponseSchema, { method: 'DELETE' }),
  };
}

function options(): TourOptionsClient {
  return {
    createVariant: (productId, body) =>
      httpRequest(tourPath(productId, '/variants'), variantSchema, { method: 'POST', body }),
    updateVariant: (productId, variantId, body) =>
      httpRequest(tourPath(productId, `/variants${segment(variantId)}`), variantSchema, {
        method: 'PATCH',
        body,
        reasons: VARIANT_REFUSALS,
      }),
    createAddon: (productId, body) =>
      httpRequest(tourPath(productId, '/addons'), addonSchema, { method: 'POST', body }),
    updateAddon: (productId, addonId, body) =>
      httpRequest(tourPath(productId, `/addons${segment(addonId)}`), addonSchema, {
        method: 'PATCH',
        body,
      }),
    createPriceRule: (variantId, body) =>
      httpRequest(rulePath(variantId), priceRuleSchema, { method: 'POST', body }),
    updatePriceRule: (variantId, ruleId, body) =>
      httpRequest(rulePath(variantId, segment(ruleId)), priceRuleSchema, {
        method: 'PATCH',
        body,
        reasons: VERSION_REFUSALS,
      }),
    deletePriceRule: (variantId, ruleId) =>
      httpRequest(rulePath(variantId, segment(ruleId)), deletePriceRuleResponseSchema, {
        method: 'DELETE',
      }),
  };
}

export const createHttpToursClient = (): ToursClient => ({ ...records(), ...options() });
