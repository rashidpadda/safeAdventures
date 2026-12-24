import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** Tours and pricing: the list (U11), on sample data. */
async function open(page: Page, state?: string, role?: string) {
  await signInAsStaff(page, state, role);
  await gotoLocale(page, '/admin/products');
}

test('lists the safaris with their price, packages and whether they are live', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tours and pricing');
  await expect(page.getByText('Sample data.')).toBeVisible();
  await expect(
    page.getByText('3 safaris and 1 experience live · prices include 5% VAT'),
  ).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Safaris 3' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  const rows = page.getByRole('tabpanel').getByRole('listitem');
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toContainText('Test Evening Safari');
  await expect(rows.first()).toContainText('From AED 129.00 · 2 packages');
  await expect(rows.first()).toContainText('Live');
  // Each tour opens its own screen; there is no create form yet, so no button for one.
  await expect(page.getByRole('tabpanel').getByRole('link')).toHaveCount(3);
  await expect(page.getByRole('button', { name: /new tour/i })).toHaveCount(0);
  await assertNoOverflow(page, '/admin/products');
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`),
  ).toEqual([]);
});

test('the menu uses the screen’s name, and nothing claims to reach the website', async ({
  page,
}) => {
  await open(page);
  await expect(page.getByRole('tabpanel')).toBeVisible();
  await expect(page.getByText(/show on the website/)).toHaveCount(0);
  if ((page.viewportSize()?.width ?? 0) < 1024) {
    await page.getByRole('button', { name: 'Open the menu' }).click();
  }
  await expect(
    page.getByRole('navigation', { name: 'Admin' }).locator('[aria-current=page]'),
  ).toHaveText('Tours and pricing');
});

test('the other group holds the experiences, hidden ones included', async ({ page }) => {
  await open(page);
  await page.getByRole('tab', { name: 'Experiences 2' }).click();
  const rows = page.getByRole('tabpanel').getByRole('listitem');
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: 'Test Hidden City Tour' })).toContainText('Hidden');
  await expect(rows.filter({ hasText: 'Test Balloon Flight' })).toContainText('1 package');
});

test('choosing a service narrows the groups and their counts', async ({ page }) => {
  await open(page);
  await page.getByRole('combobox', { name: 'Service' }).selectOption({ label: 'City tours' });
  await expect(page.getByRole('tab', { name: 'Safaris 0' })).toBeVisible();
  await expect(page.getByText('No tours in this group.')).toBeVisible();
  await page.getByRole('tab', { name: 'Experiences 1' }).click();
  await expect(page.getByRole('tabpanel').getByRole('listitem')).toContainText(
    'Test Hidden City Tour',
  );
  await assertNoOverflow(page, '/admin/products');
});

for (const [state, text] of [
  ['loading', 'Loading…'],
  ['empty', 'No tours yet'],
  ['error', 'This could not be loaded'],
  ['forbidden', 'No access'],
] as const) {
  test(`the ${state} state is shown`, async ({ page }) => {
    await open(page, state);
    await expect(page.getByRole('main')).toContainText(text);
  });
}

test('a role without catalogue rights is told so, and sees no tours', async ({ page }) => {
  await open(page, undefined, 'reservations');
  await expect(page.getByRole('main')).toContainText('No access');
  await expect(page.getByText('Test Evening Safari')).toHaveCount(0);
});

test('an ended session goes to log in', async ({ page }) => {
  await signInAsStaff(page, 'signedOut');
  // On the login page the session is over too, or it would send the person straight back.
  await page.route('**/v1/me', (route) =>
    page.url().includes('/login') ? route.fulfill({ status: 401, json: {} }) : route.fallback(),
  );
  await page.goto('/en/admin/products');
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Fproducts/);
});
