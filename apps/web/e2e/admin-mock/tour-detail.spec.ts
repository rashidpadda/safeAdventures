import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';
import { isBesideList, tourTitle } from './tour-title';

/** One tour: show or hide, copy and delete, on sample data. */
const EVENING = '000000000000000000002328';

async function openEvening(page: Page, role?: string) {
  await signInAsStaff(page, undefined, role);
  await gotoLocale(page, '/admin/products');
  await page.getByRole('link', { name: 'Test Evening Safari' }).click();
  await expect(tourTitle(page)).toHaveText('Test Evening Safari');
}

test('a tour opens from the list and passes axe', async ({ page }) => {
  await openEvening(page);
  await expect(page).toHaveURL(new RegExp(`/admin/products/${EVENING}$`));
  await expect(page.getByText('Sample data.')).toBeVisible();
  await expect(page.getByRole('main')).toContainText('From AED 129.00');
  await assertNoOverflow(page, 'tour detail');
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`),
  ).toEqual([]);
  await page.getByRole('link', { name: 'Tours and pricing' }).first().click();
  await expect(page.getByRole('tabpanel', { name: 'Safaris' })).toBeVisible();
});

test('hiding and showing changes what the website would show', async ({ page }) => {
  await openEvening(page);
  await expect(page.getByRole('main')).toContainText('Live');
  await page.getByRole('button', { name: 'Hide tour' }).click();
  await expect(page.getByRole('main')).toContainText('Hidden');
  await page.getByRole('button', { name: 'Show tour' }).click();
  await expect(page.getByRole('button', { name: 'Hide tour' })).toBeVisible();
});

test('a copy opens hidden under its own name', async ({ page }) => {
  await openEvening(page);
  await page.getByRole('button', { name: 'Copy tour' }).click();
  await expect(tourTitle(page)).toHaveText('Test Evening Safari (copy)');
  await expect(page.getByRole('button', { name: 'Show tour' })).toBeVisible();
  await expect(page).not.toHaveURL(new RegExp(EVENING));
});

test('deleting asks first, and can be refused', async ({ page }) => {
  await openEvening(page);
  await page.getByRole('button', { name: 'Delete tour' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete Test Evening Safari?' });
  await dialog.getByRole('button', { name: 'Keep it' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Delete tour' })).toBeFocused();
  await page.getByRole('button', { name: 'Delete tour' }).click();
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  // Beside the list another tour opens in its place.
  const after = isBesideList(page) ? /\/admin\/products\/[0-9a-f]{24}$/ : /\/admin\/products$/;
  await expect(page).toHaveURL(after);
  await expect(page.getByRole('tab', { name: 'Safaris 2' })).toBeVisible();
  await expect(page.getByText('Test Evening Safari')).toHaveCount(0);
});

test('a change that fails is shown, and the tour stays as it was', async ({ page }) => {
  await openEvening(page);
  await page.evaluate(() => localStorage.setItem('sa_mock_state', 'error'));
  await page.getByRole('button', { name: 'Hide tour' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hide tour' })).toBeEnabled();
});

test('an unknown tour says so, and a role without rights sees nothing', async ({ page }) => {
  await signInAsStaff(page);
  await gotoLocale(page, `/admin/products/${'0'.repeat(24)}`);
  await expect(page.getByRole('main')).toContainText('Tour not found');
  await signInAsStaff(page, undefined, 'reservations');
  await gotoLocale(page, `/admin/products/${EVENING}`);
  await expect(page.getByRole('main')).toContainText('No access');
  await expect(page.getByText('Test Evening Safari')).toHaveCount(0);
});
