import { expect, test, type Page } from '@playwright/test';
import { gotoLocale } from './helpers';

/**
 * The tour screens against the real API (BACKEND_PLAN B43). Needs it running with
 * `MONGO_MEMORY=true`, whose seeded admin is the development default, and `E2E_API=1`.
 * Each test makes its own tour and deletes it, so the shop's seeded tours are never touched.
 */
const ADMIN = { email: 'admin@safeadventures.test', password: 'SafeAdmin!2026' };
const PIXEL =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

const text = (en: string) => ({ en, ar: '' });
const saveBar = (page: Page) => page.getByRole('region', { name: 'Unsaved changes' });
const save = (page: Page) => saveBar(page).getByRole('button', { name: 'Save' }).click();
const highlights = (page: Page) => page.getByRole('group', { name: 'Highlights', exact: true });
const secondHighlight = (page: Page) =>
  highlights(page).getByRole('textbox', { name: 'Highlights 2' });

async function makeTour(page: Page, name: string) {
  const api = page.context().request;
  expect((await api.post('/v1/auth/login', { data: ADMIN })).ok()).toBe(true);
  const slug = `live-${name}-${Date.now().toString(36)}-${test.info().parallelIndex}`;
  const made = await api.post('/v1/admin/catalog/products', {
    data: {
      slug,
      type: 'safari',
      categorySlug: 'desert-safaris',
      citySlug: 'dubai',
      title: text(`Test Live Tour ${slug}`),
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
      maxPax: 6,
      allowChild: false,
      allowInfant: false,
      capacity: 20,
      slots: ['09:00'],
      cutoffMinutes: 60,
      prices: [{ paxType: 'adult', amountMinor: 10000 }],
    },
  });
  expect(added.status(), await added.text()).toBe(201);
  const read = async () => (await api.get(path)).json();
  const published = await api.patch(path, {
    data: {
      status: 'published',
      highlights: [text('Kept highlight')],
      updatedAt: (await read()).updatedAt,
    },
  });
  expect(published.ok()).toBe(true);
  return { id: String(id), variantId: String((await added.json()).id), read, path };
}

async function openTour(page: Page, id: string, tab: string) {
  await gotoLocale(page, `/admin/products/${id}`);
  await page.getByRole('tab', { name: tab, exact: true }).click();
}

test.describe('@api tours on the real API', () => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 390, 'admin screens start at 390');

  test.beforeEach(async ({ context }) => {
    await context.addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
  });

  test('a price saved in the admin is what the shop quotes', async ({ page }) => {
    const tour = await makeTour(page, 'price');
    await openTour(page, tour.id, 'Pricing');
    await page.getByLabel('Adult', { exact: true }).first().fill('150');
    await save(page);
    await expect(saveBar(page)).toHaveCount(0);

    const api = page.context().request;
    const quoted = await api.post('/v1/pricing/quote', {
      data: {
        productId: tour.id,
        variantId: tour.variantId,
        date: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10),
        slot: '09:00',
        pax: { adult: 2, child: 0, infant: 0 },
        addons: [],
      },
    });
    expect((await quoted.json()).quote.subtotalMinor).toBe(30000);
    expect((await api.delete(tour.path)).ok()).toBe(true);
  });

  test('a list saved earlier by a second editor is not overwritten', async ({ page }) => {
    const tour = await makeTour(page, 'editors');
    await openTour(page, tour.id, 'Inclusions');
    const other = await page.context().newPage();
    await openTour(other, tour.id, 'Inclusions');
    const add = async (editor: Page, value: string) => {
      await highlights(editor).getByRole('button', { name: 'Add to Highlights' }).click();
      await editor.keyboard.type(value);
    };
    await add(page, 'First editor');
    await add(other, 'Second editor');
    await save(other);
    await expect(saveBar(other)).toHaveCount(0);
    await other.close();

    // The first editor's save reads again, so it sees the other save before writing anything.
    await page.bringToFront();
    await save(page);
    await expect(saveBar(page)).toContainText('Someone else changed Highlights');
    await expect(secondHighlight(page)).toHaveValue('First editor');
    expect((await tour.read()).highlights[1].en).toBe('Second editor');

    await saveBar(page).getByRole('button', { name: 'Discard my change to it' }).click();
    await expect(secondHighlight(page)).toHaveValue('Second editor');
    expect((await page.context().request.delete(tour.path)).ok()).toBe(true);
  });

  test('a save that loses the race is refused with 409 and overwrites nothing', async ({
    page,
  }) => {
    const tour = await makeTour(page, 'race');
    await openTour(page, tour.id, 'Inclusions');
    await highlights(page).getByRole('button', { name: 'Add to Highlights' }).click();
    await page.keyboard.type('My own highlight');

    // The other save lands after this screen's read and before its write.
    let isRaced = false;
    await page.route(`**${tour.path}`, async (route) => {
      if (route.request().method() !== 'PATCH' || isRaced) return route.fallback();
      isRaced = true;
      const { highlights: theirs, updatedAt } = await tour.read();
      const won = await page.context().request.patch(tour.path, {
        data: { highlights: [...theirs, text('Their highlight')], updatedAt },
      });
      expect(won.ok()).toBe(true);
      return route.fallback();
    });
    const refused = page.waitForResponse(
      (response) => response.url().endsWith(tour.path) && response.request().method() === 'PATCH',
    );
    await save(page);
    expect((await refused).status()).toBe(409);
    await expect(saveBar(page).getByRole('alert')).toContainText('Someone else changed this');
    await expect(secondHighlight(page)).toHaveValue('My own highlight');

    await save(page);
    await expect(saveBar(page)).toContainText('Someone else changed Highlights');
    expect((await tour.read()).highlights[1].en).toBe('Their highlight');
    expect((await page.context().request.delete(tour.path)).ok()).toBe(true);
  });

  test('the sort order and the vehicle are edited on the tour’s page', async ({ page }) => {
    const tour = await makeTour(page, 'vehicle');
    const api = page.context().request;
    const given = await api.patch(tour.path, {
      data: {
        vehicle: { model: text('Test Model'), className: text('Sedan'), seats: 3, luggage: 2 },
        updatedAt: (await tour.read()).updatedAt,
      },
    });
    expect(given.ok()).toBe(true);
    await openTour(page, tour.id, 'Details');

    await page.getByLabel('Sort order').fill('42');
    await page.getByLabel('Vehicle model').fill('Test Van');
    await page.getByLabel('Vehicle class').fill('Van');
    await page.getByLabel('Seats', { exact: true }).fill('7');
    await page.getByLabel('Bags').fill('5');
    await save(page);
    await expect(saveBar(page)).toHaveCount(0);

    const saved = await tour.read();
    expect(saved.order).toBe(42);
    expect(saved.vehicle).toMatchObject({
      model: { en: 'Test Van' },
      className: { en: 'Van' },
      seats: 7,
      luggage: 5,
    });
    expect((await api.delete(tour.path)).ok()).toBe(true);
  });

  test('an uploaded photo is stored and shown to the shop', async ({ page }) => {
    const tour = await makeTour(page, 'photo');
    await openTour(page, tour.id, 'Photos');
    await page.locator('input[type=file]').setInputFiles({
      name: 'pixel.png',
      mimeType: 'image/png',
      buffer: Buffer.from(PIXEL, 'base64'),
    });
    await save(page);
    await expect(saveBar(page)).toHaveCount(0);

    const { imageKey } = await tour.read();
    expect(imageKey).toMatch(/^\/v1\/assets\/[0-9a-f]{24}$/);
    const photo = await page.context().request.get(imageKey);
    expect(photo.headers()['content-type']).toBe('image/png');
    expect((await page.context().request.delete(tour.path)).ok()).toBe(true);
  });
});
