import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, assertTapTargets, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

const section = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 640;

async function open(page: Page, staffRole?: string) {
  await signInAsStaff(page, undefined, staffRole);
  await gotoLocale(page, '/admin');
  await expect(section(page, 'Today’s departures')).toBeVisible();
}

async function expectAccessible(page: Page) {
  await assertNoOverflow(page, 'dashboard');
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`),
  ).toEqual([]);
}

test('/admin is the dashboard, marked as sample data, with the day’s figures', async ({ page }) => {
  await open(page);
  await expect(page).toHaveURL(/\/en\/admin$/);
  await expect(page.getByText('Sample data.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Good \w+, Test/);
  await expect(page.getByText(/travelling today across \d+ departure/)).toBeVisible();
  for (const label of ['Revenue today', 'New bookings today', 'Guests on tour today']) {
    await expect(page.getByText(label)).toBeVisible();
  }
  await expect(page.getByText('Refunds today')).toBeVisible();
  // Nothing without a backend.
  for (const text of [/day sheet/i, /new booking$/i, /running late/i, /pay link/i, /whatsapp/i]) {
    await expect(page.getByRole('button', { name: text })).toHaveCount(0);
  }
  await expectAccessible(page);
});

test('the menu gains a Dashboard entry that is current only on /admin', async ({ page }) => {
  await open(page);
  if ((page.viewportSize()?.width ?? 0) < 1024) {
    await page.getByRole('button', { name: 'Open the menu' }).click();
  }
  const navigation = page.getByRole('navigation', { name: 'Admin' });
  await expect(navigation.locator('[aria-current=page]')).toHaveText('Dashboard');
});

test('something needing attention opens its booking', async ({ page }) => {
  await open(page);
  const attention = section(page, 'Needs attention');
  await expect(attention).toContainText('Payment failed');
  await expect(attention).toContainText('Hotel not given');
  await attention.getByRole('link', { name: /Open booking SA-TEST0004/ }).click();
  await expect(page.getByText('SA-TEST0004').first()).toBeVisible();
});

// Its own width, so it checks the phone layout in every project.
test.describe('at phone width', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('a phone shows the figures two to a row and reaches the departures at once', async ({
    page,
  }) => {
    await open(page);
    const first = await page.getByText('Revenue today').boundingBox();
    const second = await page.getByText('New bookings today').boundingBox();
    expect(second?.y).toBe(first?.y);
    // The first departure is on screen without scrolling.
    const departures = section(page, 'Today’s departures');
    await expect(departures.getByText('Test Evening Safari')).toBeInViewport({ ratio: 1 });
  });
});

test('wider screens report the tours of the week and the sources', async ({ page }) => {
  await open(page);
  test.info().annotations.push({ type: 'layout', description: isPhone(page) ? 'phone' : 'wide' });
  const tours = section(page, 'Tours, last 7 days');
  if (isPhone(page)) {
    await expect(tours).toHaveCount(0);
    await expect(page.getByRole('table')).toHaveCount(0);
    await assertTapTargets(page, 'main');
    return;
  }
  await expect(tours.getByRole('table')).toContainText('Test Evening Safari');
  await expect(tours.getByRole('table')).toContainText('%');
  await expect(tours.getByRole('row', { name: /^All tours/ })).toContainText('AED');
  await expect(section(page, 'Where bookings came from')).toContainText('Website');
});

test('without reports.read there is no money anywhere and no tour report', async ({ page }) => {
  await open(page, 'reservations');
  for (const label of ['Revenue today', 'Refunds today', 'Tours, last 7 days']) {
    await expect(page.getByText(label)).toHaveCount(0);
  }
  await expect(page.getByRole('main')).not.toContainText('AED');
  await expect(page.getByText('New bookings today')).toBeVisible();
});

test('a day with nothing on it still renders', async ({ page }) => {
  await signInAsStaff(page, 'empty');
  await gotoLocale(page, '/admin');
  await expect(page.getByText('No departures today', { exact: true })).toBeVisible();
  await expect(page.getByText('No departures today.')).toBeVisible();
});

for (const { state, text } of [
  { state: 'loading', text: 'Loading…' },
  { state: 'error', text: 'This could not be loaded' },
  { state: 'forbidden', text: 'No access' },
]) {
  test(`the ${state} state is shown`, async ({ page }) => {
    await signInAsStaff(page, state);
    await gotoLocale(page, '/admin');
    await expect(page.getByRole('main')).toContainText(text);
    await expect(section(page, 'Today’s departures')).toHaveCount(0);
  });
}

test('an ended session goes to log in', async ({ page }) => {
  await signInAsStaff(page, 'signedOut');
  await page.route('**/v1/me', (route) =>
    page.url().includes('/login') ? route.fulfill({ status: 401, json: {} }) : route.fallback(),
  );
  await page.goto('/en/admin');
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin$/);
});

test('today’s departures open the guest list, for every width', async ({ page }) => {
  await open(page);
  const link = section(page, 'Today’s departures').getByRole('button', { name: 'Guest list' });
  await link.click();
  const dialog = page.getByRole('dialog', { name: /Guest list/ });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(link).toBeFocused();
});

test('the guest list is for the day on screen, even after midnight', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-03-14T19:00:00.000Z') });
  await signInAsStaff(page);
  await gotoLocale(page, '/admin');
  await expect(page.getByRole('button', { name: 'Guest list' })).toBeVisible();
  // 01:00 the next morning in the Gulf; the figures on screen are still yesterday's.
  await page.clock.setSystemTime(new Date('2027-03-14T21:00:00.000Z'));
  await page.getByRole('button', { name: 'Guest list' }).click();
  await expect(page.getByRole('dialog')).toContainText('14 Mar');
});
