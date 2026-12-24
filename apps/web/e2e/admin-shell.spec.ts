import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { mergeSiteSettings } from '@safeadventures/shared';
import { assertNoOverflow, gotoLocale } from './helpers';

/** The admin shell with a mocked API: every screen of the old console at its own address. */
const profile = {
  id: '64b000000000000000000001',
  name: 'Test Staff 01',
  email: 'staff01@example.test',
  role: 'admin',
};

async function mockApi(page: Page, me: { status: number; role?: string }) {
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
  await page.route('**/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/v1/me') {
      return route.fulfill({
        status: me.status,
        json: me.status === 200 ? { ...profile, role: me.role } : {},
      });
    }
    if (path === '/v1/auth/refresh') return route.fulfill({ status: 401, json: {} });
    if (path === '/v1/admin/summary') {
      return route.fulfill({
        json: { bookingsToday: 2, revenueTodayMinor: 25800, topProducts: [] },
      });
    }
    if (path === '/v1/admin/site') return route.fulfill({ json: mergeSiteSettings({}) });
    return route.fulfill({ json: [] });
  });
}

const screens = [
  { path: '/admin/bookings-classic', nav: 'Bookings', heading: /.+/ },
  { path: '/admin/products', nav: 'Products and prices', heading: 'Products and prices' },
  { path: '/admin/content/categories', nav: 'Services', heading: 'Services' },
  { path: '/admin/content/home', nav: 'Home page content', heading: /home/i },
  { path: '/admin/content/website-text', nav: 'Website text', heading: /text/i },
  { path: '/admin/content/journal', nav: 'Journal', heading: /journal/i },
  { path: '/admin/settings', nav: 'Settings', heading: 'Site and sections' },
];

for (const screen of screens) {
  test(`${screen.path} keeps its own address, fits the screen and passes axe`, async ({ page }) => {
    await mockApi(page, { status: 200, role: 'admin' });
    await gotoLocale(page, screen.path);
    await expect(page.getByRole('heading', { level: 1, name: screen.heading })).toBeVisible();
    await page.reload();
    await expect(page).toHaveURL(new RegExp(`/en${screen.path}$`));

    const isWide = (page.viewportSize()?.width ?? 0) >= 1024;
    if (isWide) {
      const current = page
        .getByRole('navigation', { name: 'Admin' })
        .locator('[aria-current=page]');
      await expect(current).toHaveText(screen.nav);
    } else {
      await page.getByRole('button', { name: 'Open the menu' }).click();
      const menu = page.getByRole('dialog', { name: 'Admin menu' });
      await expect(menu.locator('[aria-current=page]')).toHaveText(screen.nav);
      await menu.getByRole('button', { name: 'Close the menu' }).click();
    }
    await assertNoOverflow(page, screen.path);
    const results = await new AxeBuilder({ page }).analyze();
    const serious = results.violations.filter(
      (violation) => violation.impact === 'serious' || violation.impact === 'critical',
    );
    expect(serious.map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`)).toEqual(
      [],
    );
  });
}

test('/admin opens the bookings screen', async ({ page }) => {
  await mockApi(page, { status: 200, role: 'admin' });
  await gotoLocale(page, '/admin');
  await expect(page).toHaveURL(/\/en\/admin\/bookings-classic$/);
});

test('a signed-out visitor is sent to log in, with the way back', async ({ page }) => {
  await mockApi(page, { status: 401 });
  await gotoLocale(page, '/admin/products');
  await expect(page).toHaveURL(/\/en\/login\?next=%2Fadmin%2Fproducts$/);
});

test('a signed-in customer sees "No access" and no admin content', async ({ page }) => {
  await mockApi(page, { status: 200, role: 'customer' });
  await gotoLocale(page, '/admin/products');
  await expect(page.getByText('No access')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Admin' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Products and prices' })).toHaveCount(0);
});

test('while the session is being checked neither the admin nor "No access" shows', async ({
  page,
}) => {
  await mockApi(page, { status: 200, role: 'admin' });
  // Registered last, so it wins: the profile answer never arrives.
  await page.route('**/v1/me', () => undefined);
  await page.goto('/en/admin/products');
  await expect(page.getByRole('status')).toHaveText('Loading…');
  await expect(page.getByText('No access')).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Admin' })).toHaveCount(0);
});

test('only the admin drops the storefront header and footer', async ({ page }) => {
  // The storefront needs no API (it shows sample data), so it is checked without the mock.
  for (const path of ['/', '/cart', '/contact', '/login']) {
    await gotoLocale(page, path);
    await expect(page.getByRole('banner').first(), path).toBeVisible();
    await expect(page.getByRole('contentinfo'), path).toBeVisible();
  }
  await mockApi(page, { status: 200, role: 'admin' });
  await gotoLocale(page, '/admin/products');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('contentinfo')).toHaveCount(0);
  await expect(page.getByRole('banner')).toHaveCount(1);
  // One main landmark, around the screen only.
  await expect(page.getByRole('main')).toHaveCount(1);
  await expect(page.getByRole('main').getByRole('navigation')).toHaveCount(0);
});
