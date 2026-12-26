import { expect, test, type Page } from '@playwright/test';
import { defaultBusinessSettings, mergeSiteSettings } from '@safeadventures/shared';
import { tourDetailStrings } from '../src/components/admin/tours/detail/strings';
import { createTourFixtures, SAMPLE_SERVICES } from '../src/lib/admin-api/tours/fixtures';
import { oneBooking, paidBooking } from './booking-answers';
import { gotoLocale } from './helpers';
import { staffProfile } from './staff-profile';

/**
 * The access cookie lasts 15 minutes. Each screen is opened, the cookie is then "expired" (the mock
 * answers 401, as the API's guard does), and one action must refresh once and succeed.
 */
const profile = {
  id: '64b000000000000000000001',
  name: 'Test Staff 01',
  email: 'staff01@example.test',
  role: 'admin',
};
const text = (en: string) => ({ en, ar: en });
const category = {
  _id: 'c1',
  slug: 'desert-safaris',
  group: 'experiences',
  name: text('Desert safaris'),
  description: text('Dunes'),
  order: 1,
};
const tour = createTourFixtures()[0]!;
const tourPath = `/v1/admin/catalog/products/${tour.id}`;
const post = {
  _id: 'b1',
  slug: 'test-post',
  title: text('Test post'),
  excerpt: text('Excerpt'),
  body: text('Body'),
  category: text('News'),
  publishedAt: '2026-01-01',
  relatedProductSlugs: [],
};
const bookingPath = `/v1/admin/orders/${paidBooking.id}`;

function answer(path: string) {
  if (path === '/v1/me') return profile;
  if (path === '/v1/admin/me') return staffProfile();
  if (path === '/v1/admin/orders') return oneBooking;
  if (path === bookingPath) return paidBooking;
  if (path === `${bookingPath}/cancel`) return { status: 'refunded', refundMinor: 100 };
  if (path === '/v1/admin/site') {
    // As the API answers: the business settings and their version come with the rest.
    const business = defaultBusinessSettings();
    return { ...mergeSiteSettings({}), business, updatedAt: '2027-01-01T00:00:00.000Z' };
  }
  if (path === '/v1/admin/catalog/categories') return [category];
  if (path === '/v1/admin/catalog/products') return [tour];
  if (path === tourPath) return tour;
  if (path === '/v1/admin/catalog/services') return SAMPLE_SERVICES;
  if (path === '/v1/admin/posts') return [post];
  return {};
}

async function mockSession(page: Page) {
  const session = {
    isExpired: false,
    refreshes: 0,
    writes: [] as string[],
    bodies: [] as object[],
  };
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
  await page.route('**/v1/**', (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === '/v1/auth/refresh') {
      session.isExpired = false;
      session.refreshes += 1;
      return route.fulfill({ json: {} });
    }
    if (session.isExpired) return route.fulfill({ status: 401, json: {} });
    if (request.method() !== 'GET') {
      session.writes.push(`${request.method()} ${path}`);
      session.bodies.push(request.postDataJSON() ?? {});
    }
    return route.fulfill({ json: answer(path) });
  });
  return session;
}

const saves = [
  {
    path: '/admin/content/categories',
    button: 'Save service',
    write: 'PATCH /v1/admin/catalog/categories/c1',
  },
  { path: '/admin/settings/website', button: 'Save site settings', write: 'PUT /v1/admin/site' },
  { path: '/admin/content/home', button: 'Save home page', write: 'PUT /v1/admin/site' },
  { path: '/admin/content/website-text', button: 'Save text', write: 'PUT /v1/admin/site' },
];

for (const screen of saves) {
  test(`${screen.path} saves after the access cookie expired`, async ({ page }) => {
    const session = await mockSession(page);
    await gotoLocale(page, screen.path);
    const save = page.getByRole('button', { name: screen.button }).first();
    await expect(save).toBeVisible();
    session.isExpired = true;
    await save.click();
    await expect.poll(() => session.writes).toEqual([screen.write]);
    expect(session.refreshes).toBe(1);
    // An earlier form never sends the business settings back.
    expect(Object.keys(session.bodies[0]!)).not.toContain('business');
    expect(Object.keys(session.bodies[0]!)).not.toContain('updatedAt');
  });
}

test('a tour is changed after the access cookie expired', async ({ page }) => {
  const session = await mockSession(page);
  await gotoLocale(page, `/admin/products/${tour.id}`);
  const hide = page.getByRole('button', { name: tourDetailStrings.hide, exact: true });
  await expect(hide).toBeVisible();
  session.isExpired = true;
  await hide.click();
  await expect.poll(() => session.writes).toEqual([`PATCH ${tourPath}`]);
  expect(session.refreshes).toBe(1);
});

test('the journal saves after the access cookie expired', async ({ page }) => {
  const session = await mockSession(page);
  await gotoLocale(page, '/admin/content/journal');
  await page.getByRole('button', { name: /edit/i }).first().click();
  session.isExpired = true;
  await page.getByRole('button', { name: /save/i }).first().click();
  await expect.poll(() => session.writes).toEqual(['PATCH /v1/admin/posts/b1']);
  expect(session.refreshes).toBe(1);
});

test('cancel and refund reaches the API after the access cookie expired', async ({ page }) => {
  const session = await mockSession(page);
  await gotoLocale(page, `/admin/bookings/${paidBooking.id}`);
  await page.getByRole('button', { name: 'Cancel booking and refund' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: /Part of it/ }).check();
  await dialog.getByLabel('Amount to refund, AED').fill('1');
  await dialog.getByLabel('Reason').fill('Guest asked');
  session.isExpired = true;
  await dialog.getByRole('button', { name: 'Yes, cancel booking' }).click();
  await expect.poll(() => session.writes).toEqual([`POST ${bookingPath}/cancel`]);
  expect(session.refreshes).toBe(1);
});

test('the bookings screen loads with an expired access cookie', async ({ page }) => {
  const session = await mockSession(page);
  await page.addInitScript(() => localStorage.setItem('sa_session', '1'));
  // Expire as soon as the gate has let the staff member in.
  page.on('response', (response) => {
    const isGate = /\/v1\/(admin\/)?me$/.test(response.url());
    if (isGate && session.refreshes === 0) session.isExpired = true;
  });
  await gotoLocale(page, '/admin/bookings');
  await expect(page.getByText(paidBooking.reference).first()).toBeVisible();
  expect(session.refreshes).toBe(1);
});
