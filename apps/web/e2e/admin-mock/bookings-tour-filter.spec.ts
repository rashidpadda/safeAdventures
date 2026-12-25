import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** The bookings list, narrowed to one tour. */
async function open(page: Page, role?: string) {
  await signInAsStaff(page, undefined, role);
  await gotoLocale(page, '/admin/bookings');
  await expect(page.getByRole('table')).toBeVisible();
}

test('choosing a tour narrows the list, and reload keeps it', async ({ page }) => {
  await open(page);
  const tour = page.getByRole('combobox', { name: 'Tour' });
  await tour.selectOption({ label: 'Test Balloon Flight' });
  await expect(page).toHaveURL(/productId=000000000000000000002329/);
  const rows = page.getByRole('table').locator('tbody tr');
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('SA-TEST0001');
  await page.reload();
  await expect(tour).toHaveValue('000000000000000000002329');
  await expect(rows).toHaveCount(1);
  await assertNoOverflow(page, '/admin/bookings');
  await tour.selectOption({ label: 'All tours' });
  await expect(page).not.toHaveURL(/productId/);
});

test('without catalogue rights there is no tour filter', async ({ page }) => {
  await open(page, 'reservations');
  await expect(page.getByRole('combobox', { name: 'Sort' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Tour' })).toHaveCount(0);
});

test('a tour in the address that is not in the list is named, and can be cleared', async ({
  page,
}) => {
  await signInAsStaff(page);
  await gotoLocale(page, `/admin/bookings?productId=${'0'.repeat(24)}`);
  const tour = page.getByRole('combobox', { name: 'Tour' });
  await expect(tour.locator('option:checked')).toHaveText('Unknown tour');
  await tour.selectOption({ label: 'All tours' });
  await expect(page).not.toHaveURL(/productId/);
  await expect(page.getByRole('table')).toBeVisible();
});

test('a tour filter can be cleared by someone who cannot see the tour names', async ({ page }) => {
  await signInAsStaff(page, undefined, 'reservations');
  await gotoLocale(page, '/admin/bookings?productId=000000000000000000002329');
  await page.getByRole('button', { name: 'Show all tours' }).click();
  await expect(page).not.toHaveURL(/productId/);
  await expect(page.getByRole('button', { name: 'Show all tours' })).toHaveCount(0);
});
