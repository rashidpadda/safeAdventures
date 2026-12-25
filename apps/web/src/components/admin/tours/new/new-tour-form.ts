import { createProductRequestSchema, type ProductType } from '@safeadventures/shared';
import type { CreateProductInput } from '@/lib/admin-api/tours/client';

/** The cities the catalogue is seeded with. There is no admin list of cities to read yet. */
export const CITY_SLUGS = ['dubai', 'abu-dhabi', 'sharjah'] as const;

/** What is typed. Numbers stay text until sent, so a blank box is never read as zero. */
export interface NewTourForm {
  title: string;
  slug: string;
  type: ProductType;
  categorySlug: string;
  citySlug: string;
  meetingText: string;
  latitude: string;
  longitude: string;
  durationMinutes: string;
  confirmationType: 'instant' | 'on_request';
  cancellationKind: 'free_until_hours' | 'partial' | 'non_refundable';
  cancellationHours: string;
  cancellationPercent: string;
  imageKey: string;
}

export const BLANK_TOUR: NewTourForm = {
  title: '',
  slug: '',
  type: 'safari',
  categorySlug: '',
  citySlug: 'dubai',
  meetingText: '',
  latitude: '',
  longitude: '',
  durationMinutes: '',
  confirmationType: 'instant',
  cancellationKind: 'free_until_hours',
  cancellationHours: '24',
  cancellationPercent: '',
  imageKey: '',
};

export type NewTourBox =
  | 'title'
  | 'slug'
  | 'categorySlug'
  | 'meetingText'
  | 'latitude'
  | 'longitude'
  | 'durationMinutes'
  | 'hours'
  | 'percent'
  | 'imageKey';

export function slugFrom(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-/, '')
    .slice(0, 80)
    .replace(/-$/, '');
}

const numberOf = (typed: string) => (typed.trim() ? Number(typed) : undefined);
const NO_TEXT = { en: '', ar: '' };
const POINT_BOXES: Record<string, NewTourBox> = {
  text: 'meetingText',
  lat: 'latitude',
  lng: 'longitude',
};

function cancellationOf(form: NewTourForm) {
  const kind = form.cancellationKind;
  return {
    kind,
    summary: NO_TEXT,
    ...(kind === 'non_refundable' ? {} : { hours: numberOf(form.cancellationHours) }),
    ...(kind === 'partial' ? { percent: numberOf(form.cancellationPercent) } : {}),
  };
}

/** The request to send, or the boxes that stop it. */
export function requestOf(
  form: NewTourForm,
): { request: CreateProductInput; wrong?: never } | { request?: never; wrong: NewTourBox[] } {
  const parsed = createProductRequestSchema.safeParse({
    slug: form.slug,
    type: form.type,
    categorySlug: form.categorySlug,
    citySlug: form.citySlug,
    title: { en: form.title, ar: '' },
    summary: NO_TEXT,
    description: NO_TEXT,
    meetingPoint: {
      lat: numberOf(form.latitude),
      lng: numberOf(form.longitude),
      text: { en: form.meetingText, ar: '' },
    },
    durationMinutes: numberOf(form.durationMinutes),
    confirmationType: form.confirmationType,
    cancellation: cancellationOf(form),
    seoTitle: NO_TEXT,
    seoDescription: NO_TEXT,
    imageKey: form.imageKey,
  });
  if (parsed.success) return { request: parsed.data };
  const boxes = parsed.error.issues.map(({ path: [head, part] }) => {
    if (head === 'meetingPoint') return POINT_BOXES[String(part)];
    if (head === 'cancellation') return part as NewTourBox;
    return head as NewTourBox;
  });
  return { wrong: [...new Set(boxes)].filter((box): box is NewTourBox => Boolean(box)) };
}
