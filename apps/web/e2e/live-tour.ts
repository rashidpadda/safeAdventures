import { expect, test, type Page } from '@playwright/test';

/** A published tour made for one test: selling a seeded one would take other specs' seats. */
export const ADMIN = { email: 'admin@safeadventures.test', password: 'SafeAdmin!2026' };
export const SLOT = '18:00';
export const text = (en: string) => ({ en, ar: '' });

export async function makeTour(page: Page, name = 'calendar') {
  const api = page.context().request;
  expect((await api.post('/v1/auth/login', { data: ADMIN })).ok()).toBe(true);
  const slug = `live-${name}-${Date.now().toString(36)}-${test.info().parallelIndex}`;
  const title = `Test Live Tour ${slug}`;
  const made = await api.post('/v1/admin/catalog/products', {
    data: {
      slug,
      type: 'safari',
      categorySlug: 'desert-safaris',
      citySlug: 'dubai',
      title: text(title),
      summary: text('Test tour'),
      description: text('Test tour'),
      meetingPoint: { lat: 25, lng: 55, text: text('Test point') },
      durationMinutes: 60,
      confirmationType: 'instant',
      cancellation: { kind: 'free_until_hours', hours: 24, summary: text('Test terms') },
      seoTitle: text('Test'),
      seoDescription: text('Test'),
      imageKey: 'dune-bashing',
    },
  });
  expect(made.status(), await made.text()).toBe(201);
  const { id } = await made.json();
  const path = `/v1/admin/catalog/products/${id}`;
  const added = await api.post(`${path}/variants`, {
    data: {
      name: text('Shared seat'),
      kind: 'shared',
      minPax: 1,
      maxPax: 20,
      allowChild: false,
      allowInfant: false,
      capacity: 20,
      slots: [SLOT],
      cutoffMinutes: 60,
      prices: [{ paxType: 'adult', amountMinor: 10000 }],
    },
  });
  expect(added.status(), await added.text()).toBe(201);
  const { updatedAt } = await (await api.get(path)).json();
  expect((await api.patch(path, { data: { status: 'published', updatedAt } })).ok()).toBe(true);
  return { id: String(id), variantId: String((await added.json()).id), title, path };
}
