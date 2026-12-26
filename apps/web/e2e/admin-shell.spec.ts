import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { mergeSiteSettings } from '@safeadventures/shared';
import { assertNoOverflow, gotoLocale } from './helpers';
import { noBookings, quietDay, quietReport } from './booking-answers';
import { staffProfile } from './staff-profile';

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
    if (path === '/v1/admin/me') {
      // The API refuses a customer outright.
      const status = me.status === 200 && me.role !== 'admin' ? 403 : me.status;
      return route.fulfill({ status, json: status === 200 ? staffProfile() : {} });
    }
    if (path === '/v1/auth/refresh') return route.fulfill({ status: 401, json: {} });
    if (path === '/v1/admin/dashboard') return route.fulfill({ json: quietDay });
    if (path === '/v1/admin/reports/tours') return route.fulfill({ json: quietReport });
    if (path === '/v1/admin/site') return route.fulfill({ json: mergeSiteSettings({}) });
    if (path === '/v1/admin/orders') return route.fulfill({ json: noBookings });
    return route.fulfill({ json: [] });
  });
}

const screens = [
  { path: '/admin', nav: 'Dashboard', heading: /Good (morning|afternoon|evening)/ },
  { path: '/admin/bookings', nav: 'Bookings', heading: 'Bookings' },
  { path: '/admin/calendar', nav: 'Calendar', heading: 'Availability' },
  { path: '/admin/products', nav: 'Tours and pricing', heading: 'Tours and pricing' },
  { path: '/admin/promos', nav: 'Promo codes', heading: 'Promo codes' },
  { path: '/admin/customers', nav: 'Customers', heading: 'Customers' },
  { path: '/admin/partners', nav: 'Partners', heading: 'Partners' },
  { path: '/admin/content/categories', nav: 'Services', heading: 'Services' },
  { path: '/admin/content/home', nav: 'Home page content', heading: /home/i },
  { path: '/admin/content/website-text', nav: 'Website text', heading: /text/i },
  { path: '/admin/content/journal', nav: 'Journal', heading: /journal/i },
  { path: '/admin/payments', nav: 'Payments and refunds', heading: 'Payments and refunds' },
  { path: '/admin/settings', nav: 'Settings', heading: 'Business' },
  { path: '/admin/team', nav: 'Team and roles', heading: 'Team and roles' },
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

test('/admin is the dashboard', async ({ page }) => {
  await mockApi(page, { status: 200, role: 'admin' });
  await gotoLocale(page, '/admin');
  await expect(page).toHaveURL(/\/en\/admin$/);
  await expect(page.getByText('Revenue today')).toBeVisible();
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
  await expect(page.getByRole('heading', { name: 'Tours and pricing' })).toHaveCount(0);
});

test('while the session is being checked neither the admin nor "No access" shows', async ({
  page,
}) => {
  await mockApi(page, { status: 200, role: 'admin' });
  // Registered last, so it wins: the profile answer never arrives.
  await page.route('**/v1/{me,admin/me}', () => undefined);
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

test('the first Tab offers a skip link that moves to the screen', async ({ page }) => {
  await mockApi(page, { status: 200, role: 'admin' });
  await gotoLocale(page, '/admin/products');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
});

for (const path of ['/admin/nothing-here', '/admin/products/a/b']) {
  test(`${path} says "Page not found" inside the admin`, async ({ page }) => {
    await mockApi(page, { status: 200, role: 'admin' });
    await gotoLocale(page, path);
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await expect(page.getByRole('main')).toHaveCount(1);
    if ((page.viewportSize()?.width ?? 0) >= 1024) {
      await expect(page.getByRole('navigation', { name: 'Admin' })).toBeVisible();
    } else {
      await expect(page.getByRole('button', { name: 'Open the menu' })).toBeVisible();
    }
    await assertNoOverflow(page, path);
  });
}

test('an unknown admin address gives visitors the usual access states', async ({ page }) => {
  await mockApi(page, { status: 200, role: 'customer' });
  await gotoLocale(page, '/admin/nothing-here');
  await expect(page.getByText('No access')).toBeVisible();
});

test('staff can sign out from the admin', async ({ page }) => {
  await mockApi(page, { status: 200, role: 'admin' });
  const signOuts: string[] = [];
  await page.route('**/v1/auth/logout', (route) => {
    signOuts.push(route.request().method());
    return route.fulfill({ json: {} });
  });
  await gotoLocale(page, '/admin/products');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/en$/);
  expect(signOuts).toEqual(['POST']);
});

test('a failed sign-out stays on the screen and says so', async ({ page }) => {
  await mockApi(page, { status: 200, role: 'admin' });
  await page.route('**/v1/auth/logout', (route) => route.abort('failed'));
  await gotoLocale(page, '/admin/products');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'still signed in' })).toBeVisible();
  await expect(page).toHaveURL(/\/en\/admin\/products$/);
});

test('home content fields stay inside their cards', async ({ page }) => {
  await mockApi(page, { status: 200, role: 'admin' });
  await gotoLocale(page, '/admin/content/home');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const spilling = await page.evaluate(() =>
    Array.from(document.querySelectorAll('main input, main select'))
      .filter((field) => {
        const box = field.parentElement?.getBoundingClientRect();
        const rect = field.getBoundingClientRect();
        return box !== undefined && rect.width > 0 && rect.right > box.right + 1;
      })
      .map((field) => field.getAttribute('aria-label') ?? field.tagName),
  );
  expect(spilling).toEqual([]);
  await expect(page.getByText('Website text tab')).toHaveCount(0);
});

test('a normal build shows the live bookings screen, with no sample data', async ({ page }) => {
  await mockApi(page, { status: 200, role: 'admin' });
  await gotoLocale(page, '/admin/bookings');
  await expect(page.getByRole('tab', { name: /All/ })).toBeVisible();
  await expect(page.getByText(/sample data|SA-TEST/i)).toHaveCount(0);
});

/** Release safety (PHASE2_PLAN): a build without the mock flag is a working admin panel. */
test('the menu lists only screens that exist, at the addresses they always had', async ({
  page,
}) => {
  await mockApi(page, { status: 200, role: 'admin' });
  await gotoLocale(page, '/admin');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  if ((page.viewportSize()?.width ?? 0) < 1024) {
    await page.getByRole('button', { name: 'Open the menu' }).click();
  }
  const links = page.getByRole('navigation', { name: 'Admin' }).getByRole('link');
  await expect(links).toHaveText(screens.map((screen) => screen.nav));
  const hrefs = await links.evaluateAll((all) => all.map((link) => link.getAttribute('href')));
  expect(hrefs).toEqual(screens.map((screen) => `/en${screen.path}`));
});

test('/admin/dashboard has no screen and says so', async ({ page }) => {
  await mockApi(page, { status: 200, role: 'admin' });
  await gotoLocale(page, '/admin/dashboard');
  await expect(page.getByText('Not available yet')).toBeVisible();
  await expect(page.getByText('Page not found')).toHaveCount(0);
});

test('nothing on a normal build talks about sample data', async ({ page }) => {
  await mockApi(page, { status: 200, role: 'admin' });
  for (const screen of screens) {
    await gotoLocale(page, screen.path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText(/sample data|SA-TEST/i), screen.path).toHaveCount(0);
  }
});

test.describe('the phone bottom bar in a build without the flag', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('has no dead entry: Today, Bookings and More', async ({ page }) => {
    await mockApi(page, { status: 200, role: 'admin' });
    await gotoLocale(page, '/admin/settings');
    const bar = page.getByRole('navigation', { name: 'Shortcuts' });
    await expect(bar.getByRole('link')).toHaveText(['Today', 'Bookings']);
    await expect(bar.getByRole('link').last()).toHaveAttribute('href', '/en/admin/bookings');
    await expect(bar.getByRole('button', { name: 'More' })).toBeVisible();
  });
});

test('a member switched off while the admin is open lands on log in, once', async ({ page }) => {
  await mockApi(page, { status: 401 });
  const calls = { gate: 0 };
  const arrivals: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/v1/admin/me') calls.gate += 1;
  });
  page.on('framenavigated', (frame) => {
    const path = new URL(frame.url()).pathname;
    if (frame === page.mainFrame() && arrivals.at(-1) !== path) arrivals.push(path);
  });
  await page.addInitScript(() => localStorage.setItem('sa_session', '1'));

  await gotoLocale(page, '/admin/products');

  await expect(page).toHaveURL(/\/en\/login\?next=%2Fadmin%2Fproducts$/);
  await expect(page.locator('main form input[type=password]')).toBeVisible();
  await page.waitForTimeout(1500);
  expect(arrivals).toEqual(['/en/admin/products', '/en/login']);
  expect(calls.gate).toBeLessThanOrEqual(2);
});

test('an export too large to make says what to do', async ({ page }) => {
  await mockApi(page, { status: 200, role: 'admin' });
  await page.route('**/v1/admin/payments**', (route) =>
    route.request().url().includes('export.csv')
      ? route.fulfill({ status: 422, json: { statusCode: 422, code: 'EXPORT_TOO_LARGE' } })
      : route.fulfill({
          json: {
            items: [],
            total: 0,
            page: 1,
            pageSize: 25,
            totals: { collectedMinor: 0, refundedMinor: 0, dueMinor: 0 },
          },
        }),
  );
  await gotoLocale(page, '/admin/payments');
  await page.getByRole('button', { name: /Export/ }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Narrow the filters' })).toBeVisible();
});
