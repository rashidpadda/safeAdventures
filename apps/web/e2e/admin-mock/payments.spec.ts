import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** Money in and out, on sample bookings. No money moves. */
// A table where there is room, a list of cards below; only one of the two is shown.
const rows = (page: Page) =>
  page
    .getByRole('table', { name: 'Payments' })
    .locator('tbody tr')
    .or(page.getByRole('list', { name: 'Payments' }).getByRole('listitem'));
const refundButton = (page: Page) => page.getByRole('button', { name: /^Refund SA-/ }).first();
const setState = (page: Page, state: string) =>
  page.evaluate((value) => localStorage.setItem('sa_mock_state', value), state);

async function openPayments(page: Page, staffRole?: string) {
  await signInAsStaff(page, undefined, staffRole);
  await gotoLocale(page, '/admin/payments');
  await expect(rows(page).first()).toBeVisible();
}

test('payments are listed with totals, filtered and downloaded', async ({ page }) => {
  await openPayments(page);
  await expect(rows(page)).toHaveCount(25);
  await expect(page.getByText('Collected')).toBeVisible();
  await assertNoOverflow(page, 'payments');
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`),
  ).toEqual([]);
  await page.getByRole('combobox', { name: 'Type' }).selectOption('refund');
  await expect(rows(page).first()).toContainText('−AED');
  await expect(rows(page).first().getByRole('button')).toHaveCount(0);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  expect((await download).suggestedFilename()).toBe('payments.csv');
});

test('a part refund is checked, confirmed, and leaves the booking active', async ({ page }) => {
  await openPayments(page);
  const name = (await refundButton(page).getAttribute('aria-label')) ?? '';
  await refundButton(page).click();
  const dialog = page.getByRole('dialog', { name });
  await expect(dialog).toContainText('The booking stays active');
  await dialog.getByRole('button', { name: 'Review refund' }).click();
  const amount = dialog.getByRole('textbox', { name: 'Amount (AED)' });
  await expect(amount).toHaveAttribute('aria-invalid', 'true');
  await expect(amount).toBeFocused();
  await amount.fill('10');
  await dialog.getByRole('textbox', { name: 'Reason' }).fill('Late pickup');
  await dialog.getByRole('button', { name: 'Review refund' }).click();
  await expect(dialog).toContainText('Refund AED 10.00');
  await dialog.getByRole('button', { name: 'Refund AED 10.00' }).dblclick();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'Refunded AED 10.00' })).toBeVisible();
});

test('an unanswered refund is not retried: the payments are read again', async ({ page }) => {
  await openPayments(page);
  await refundButton(page).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Amount (AED)' }).fill('10');
  await dialog.getByRole('textbox', { name: 'Reason' }).fill('x');
  await dialog.getByRole('button', { name: 'Review refund' }).click();
  await setState(page, 'error');
  await dialog.getByRole('button', { name: 'Refund AED 10.00' }).click();
  await expect(dialog.getByRole('alert')).toContainText('could not confirm');
  await expect(dialog.getByRole('button', { name: /^Refund AED/ })).toHaveCount(0);
  await setState(page, 'normal');
  await dialog.getByRole('button', { name: 'Reload payments' }).click();
  await expect(dialog).toHaveCount(0);
});

test('without the refund permission there is no refund button', async ({ page }) => {
  await openPayments(page, 'finance');
  await expect(page.getByRole('button', { name: /^Refund SA-/ }).first()).toBeVisible();
  await signInAsStaff(page, undefined, 'reservations');
  await gotoLocale(page, '/admin/payments');
  await expect(page.getByText('No access')).toBeVisible();
});
