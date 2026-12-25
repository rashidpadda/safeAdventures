/** The service rows the categories panel reads (`GET /v1/admin/catalog/categories`). */
export type LocalizedText = { en: string; ar: string };

export interface AdminCategory {
  _id: string;
  slug: string;
  group: string;
  name: LocalizedText;
  description: LocalizedText;
  order: number;
  enabled?: boolean;
}
