/**
 * For tests that are not about versions: each change is sent as made on the record as it is now.
 */
import type {
  ToursClient,
  UpdatePriceRuleInput,
  UpdateProductInput,
  UpdateVariantInput,
} from './client.ts';

export function asReadNow(client: ToursClient) {
  const tours = async () => {
    const list = await client.list();
    return list.ok ? list.data : [];
  };
  const variants = async () => (await tours()).flatMap((tour) => tour.variants);
  return {
    ...client,
    update: async (productId: string, change: Omit<UpdateProductInput, 'updatedAt'>) => {
      const tour = (await tours()).find((entry) => entry.id === productId);
      return client.update(productId, { ...change, updatedAt: tour?.updatedAt ?? '' });
    },
    updateVariant: async (
      productId: string,
      variantId: string,
      change: Omit<UpdateVariantInput, 'updatedAt'>,
    ) => {
      const variant = (await variants()).find((entry) => entry.id === variantId);
      const request = { ...change, updatedAt: variant?.updatedAt ?? '' };
      return client.updateVariant(productId, variantId, request);
    },
    updatePriceRule: async (
      variantId: string,
      ruleId: string,
      change: Omit<UpdatePriceRuleInput, 'updatedAt'>,
    ) => {
      const rules = (await variants()).flatMap((variant) => variant.priceRules);
      const rule = rules.find((entry) => entry.id === ruleId);
      const request = { ...change, updatedAt: rule?.updatedAt ?? '' };
      return client.updatePriceRule(variantId, ruleId, request);
    },
  };
}
