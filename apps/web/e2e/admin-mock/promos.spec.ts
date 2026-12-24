import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** Discount codes, on sample data. */
// A table where there is room, a list of cards below; only one of the two is shown.
const rows = (page: Page) =>
  page
    .getByRole('table', { name: 'Codes' })
    .locator('tbody tr')
    .or(page.getByRole('list', { name: 'Codes' }).getByRole('listitem'));
const row = (page: Page, code: string) => rows(page).filter({ hasText: code });

async function openPromos(page: Page) {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/promos');
  await expect(rows(page)).toHaveCount(5);
}

test('codes are listed with their figures, and filtered to the live ones', async ({ page }) => {
  await openPromos(page);
  await expect(page.getByText('33 of 150 bookings')).toBeVisible();
  await expect(row(page, 'TESTFIRST')).toContainText('AED 50.00 off');
  await expect(row(page, 'TESTFIRST')).toContainText('Live');
  await expect(row(page, 'TESTSOON')).toContainText('Scheduled');
  await expect(row(page, 'TESTPAST')).toContainText('Ended');
  await assertNoOverflow(page, 'promos');
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`),
  ).toEqual([]);
  await page.getByRole('tab', { name: /^Live/ }).click();
  await expect(rows(page)).toHaveCount(3);
});

test('a code is added, and mistakes are explained', async ({ page }) => {
  await openPromos(page);
  await page.getByRole('button', { name: 'New code' }).click();
  const dialog = page.getByRole('dialog', { name: 'New promo code' });
  const save = dialog.getByRole('button', { name: 'Save code' });
  const code = dialog.getByRole('textbox', { name: 'Code' });
  await save.click();
  await expect(code).toHaveAttribute('aria-invalid', 'true');
  await expect(code).toBeFocused();
  await code.fill('testfirst');
  await dialog.getByRole('textbox', { name: 'Amount (AED) or percent' }).fill('25');
  await dialog.getByRole('textbox', { name: 'Total uses' }).fill('20');
  await save.click();
  await expect(dialog.getByRole('alert')).toContainText('already exists');
  await code.fill('TESTNEW');
  await save.click();
  await expect(dialog).toHaveCount(0);
  await expect(row(page, 'TESTNEW')).toContainText('AED 25.00 off');
});

test('a code is edited and paused', async ({ page }) => {
  await openPromos(page);
  await page.getByRole('button', { name: 'Edit TESTFIRST' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit TESTFIRST' });
  await dialog.getByRole('textbox', { name: 'Total uses' }).fill('2');
  await dialog.getByRole('button', { name: 'Save code' }).click();
  await expect(dialog.getByRole('alert')).toContainText('already used');
  await dialog.getByRole('textbox', { name: 'Total uses' }).fill('900');
  await dialog.getByRole('button', { name: 'Save code' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(row(page, 'TESTFIRST')).toContainText('41 of 900 used');
  await page.getByRole('button', { name: 'Pause TESTFIRST' }).click();
  await expect(row(page, 'TESTFIRST')).toContainText('Paused');
  await expect(page.getByRole('button', { name: 'Resume TESTFIRST' })).toBeFocused();
});

test('codes need the pricing permission', async ({ page }) => {
  await signInAsStaff(page, undefined, 'finance');
  await gotoLocale(page, '/admin/promos');
  await expect(page.getByText('No access')).toBeVisible();
});
