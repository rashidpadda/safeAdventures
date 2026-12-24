import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

const idOf = (number: number) => number.toString(16).padStart(24, '0');
const section = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const confirm = (page: Page) => page.getByRole('button', { name: 'Yes, cancel booking' });

async function open(page: Page, number: number) {
  await signInAsStaff(page);
  await gotoLocale(page, `/admin/bookings/${idOf(number)}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/SA-TEST00/);
}

async function openCancel(page: Page) {
  await page.getByRole('button', { name: 'Cancel booking and refund' }).click();
  return page.getByRole('dialog', { name: 'Cancel booking SA-TEST0001?' });
}

test('nothing is chosen for you: a reason and a refund choice are both needed', async ({
  page,
}) => {
  await open(page, 1);
  const dialog = await openCancel(page);
  for (const radio of await dialog.getByRole('radio').all()) await expect(radio).not.toBeChecked();
  await expect(confirm(page)).toBeDisabled();
  await dialog.getByLabel('Reason').fill('Guest asked');
  await expect(confirm(page)).toBeDisabled();
  await dialog.getByRole('radio', { name: /Part of it/ }).check();
  for (const amount of ['0', '9999', 'abc']) {
    await dialog.getByLabel('Amount to refund, AED').fill(amount);
    await expect(confirm(page)).toBeDisabled();
  }
  const results = await new AxeBuilder({ page }).include('[role=dialog]').analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
});

test('a partial refund is recorded and shown everywhere, without claiming money moved', async ({
  page,
}) => {
  await open(page, 1);
  const dialog = await openCancel(page);
  await dialog.getByRole('radio', { name: /Part of it/ }).check();
  await dialog.getByLabel('Amount to refund, AED').fill('100.50');
  await dialog.getByLabel('Reason').fill('Guest asked');
  await confirm(page).click();
  const outcome = page.getByRole('status').filter({ hasText: 'Cancelled in the sample data' });
  await expect(outcome).toContainText('AED 100.50. No money moved.');
  await expect(outcome).toBeFocused();
  await expect(section(page, 'Cancellation')).toContainText('Guest asked');
  await expect(section(page, 'Payment')).toContainText('Partly returned');
  await expect(section(page, 'Activity and notes')).toContainText('Booking cancelled');
  await expect(page.getByRole('button', { name: /Cancel booking/ })).toHaveCount(0);
  // Back in the list the booking has moved tab, without a reload.
  await page.getByRole('link', { name: 'Bookings', exact: true }).last().click();
  await expect(page.getByRole('tab', { name: /Cancelled 3/ })).toBeVisible();
});

test('an unpaid booking is cancelled with no refund to choose and none promised', async ({
  page,
}) => {
  await open(page, 3);
  await page.getByRole('button', { name: 'Cancel booking', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('No payment has been received yet');
  await expect(dialog.getByRole('radio')).toHaveCount(0);
  await dialog.getByLabel('Reason').fill('Duplicate');
  await confirm(page).click();
  await expect(page.getByRole('status').filter({ hasText: 'Cancelled' })).toContainText('AED 0.00');
});

test('keeping the booking changes nothing and returns to the button', async ({ page }) => {
  await open(page, 1);
  await openCancel(page);
  await page.getByRole('button', { name: 'Keep booking' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Cancel booking and refund' })).toBeFocused();
  await expect(page.getByRole('heading', { level: 1 }).locator('..')).toContainText('Confirmed');
});

test('a closed booking offers no cancellation', async ({ page }) => {
  await open(page, 6);
  await expect(page.getByRole('button', { name: /Cancel booking/ })).toHaveCount(0);
});

test('notes and pickup changes appear; resending says nothing was sent', async ({ page }) => {
  await open(page, 1);
  await page.getByLabel('Internal note').fill('Guest will be in the lobby');
  await page.getByRole('button', { name: 'Add note' }).click();
  await expect(section(page, 'Activity and notes')).toContainText('Guest will be in the lobby');
  await expect(page.getByLabel('Internal note')).toHaveValue('');

  await page.getByRole('button', { name: 'Edit pickup' }).click();
  await page.getByLabel('Pickup hotel or address').fill('Test Hotel Changed');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(section(page, 'Trips')).toContainText('Test Hotel Changed');
  await expect(section(page, 'Activity and notes')).toContainText('Pickup changed');

  await page.getByRole('button', { name: 'Resend voucher' }).click();
  await expect(page.getByText('Nothing was sent: this is sample data.')).toBeVisible();
});

test('a failed change keeps what was typed and says it is not confirmed', async ({ page }) => {
  await open(page, 1);
  await page.getByLabel('Internal note').fill('Keep me');
  await page.evaluate(() => localStorage.setItem('sa_mock_state', 'error'));
  await page.getByRole('button', { name: 'Add note' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'could not confirm' })).toBeVisible();
  await expect(page.getByLabel('Internal note')).toHaveValue('Keep me');
});
