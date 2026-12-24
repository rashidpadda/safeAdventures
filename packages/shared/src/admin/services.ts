/**
 * The services (categories) tours belong to, for choosing and filtering: the slug and name of each,
 * from `GET /v1/admin/catalog/categories` (`catalog.write`).
 */
import { z } from 'zod';
import { localizedText, slugSchema } from './catalog-values';

export const serviceOptionSchema = z
  .object({ slug: slugSchema, name: localizedText(80, { required: true }) })
  .strict();
export type ServiceOption = z.infer<typeof serviceOptionSchema>;
export const serviceOptionListSchema = z.array(serviceOptionSchema);
