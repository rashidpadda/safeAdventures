/** The catalogue rows the admin reads today (`GET /v1/admin/catalog/*`), shared by two panels. */
export type LocalizedText = { en: string; ar: string };

export interface AdminVariant {
  id: string;
  slug: string;
  name: LocalizedText;
  kind: string;
  minPax: number;
  maxPax: number;
  capacity: number;
  slots: string[];
  prices: Record<string, number>;
}

export interface AdminAddon {
  id?: string;
  slug?: string;
  name: LocalizedText;
  priceMinor: number;
  perPax: boolean;
  maxQty: number;
  remove?: boolean;
}

export interface AdminProduct {
  id: string;
  slug: string;
  type: string;
  categorySlug: string;
  status: string;
  order: number;
  featured: boolean;
  title: LocalizedText;
  summary: LocalizedText;
  description: LocalizedText;
  highlights: LocalizedText[];
  inclusions: LocalizedText[];
  exclusions: LocalizedText[];
  importantInfo: LocalizedText[];
  badges: string[];
  imageKey: string;
  durationMinutes: number;
  fromPriceMinor: number;
  vehicle: {
    model: LocalizedText;
    className: LocalizedText;
    seats: number;
    luggage: number;
  } | null;
  variants: AdminVariant[];
  addons: AdminAddon[];
}

export interface AdminCategory {
  _id: string;
  slug: string;
  group: string;
  name: LocalizedText;
  description: LocalizedText;
  order: number;
  enabled?: boolean;
}
