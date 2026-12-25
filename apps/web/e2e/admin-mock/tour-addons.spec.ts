import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** A tour's extras, on sample data. */
// A table where there is room, a list of cards on a phone; only one of the two is shown.
const rows = (page: Page) =>
  page
    .getByRole('table', { name: 'Extras' })
    .locator('tbody tr')
    .or(page.getByRole('list', { name: 'Extras' }).getByRole('listitem'));
const dialog = (page: Page) => page.getByRole('dialog', { name: /extra/ });
const setState = (page: Page, state: string) =>
  page.evaluate((value) => localStorage.setItem('sa_mock_state', value), state);

async function openExtras(page: Page) {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/products');
  await page.getByRole('link', { name: 'Test Evening Safari' }).click();
  await page.getByRole('tab', { name: 'Pricing' }).click();
  await expect(rows(page)).toHaveCount(1);
}

test('an extra is added, edited and taken off sale', async ({ page }) => {
  await openExtras(page);
  await page.getByRole('button', { name: 'Add extra' }).click();
  await dialog(page).getByRole('textbox', { name: 'Name', exact: true }).fill('Test camel ride');
  await dialog(page).getByRole('textbox', { name: 'Price (AED)' }).fill('45.50');
  await dialog(page).getByRole('button', { name: 'Save extra' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(rows(page)).toHaveCount(2);
  const added = rows(page).filter({ hasText: 'Test camel ride' });
  await expect(added).toContainText('AED 45.50');
  await expect(added).toContainText('For each guest');

  await assertNoOverflow(page, 'extras');
  const edit = page.getByRole('button', { name: 'Edit Test camel ride' });
  await edit.scrollIntoViewIfNeeded();
  await expect(edit).toBeInViewport({ ratio: 1 });
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`),
  ).toEqual([]);

  await edit.click();
  await dialog(page).getByRole('spinbutton', { name: 'Most per booking' }).fill('3');
  await dialog(page).getByRole('button', { name: 'Save extra' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(added).toContainText('3');

  // The box follows the saved extra, so it clears once the save is done.
  const onSale = page.getByRole('checkbox', { name: 'Test camel ride is on sale' });
  await onSale.click();
  await expect(onSale).not.toBeChecked();
});

test('bad boxes are explained, and the page draft is untouched', async ({ page }) => {
  await openExtras(page);
  const capacity = page.getByRole('spinbutton', { name: 'Capacity per departure' }).first();
  await capacity.fill('33');
  await page.getByRole('button', { name: 'Add extra' }).click();
  await dialog(page).getByRole('button', { name: 'Save extra' }).click();
  await expect(dialog(page).getByText('Give the extra a name')).toBeVisible();
  await expect(dialog(page).getByRole('textbox', { name: 'Name', exact: true })).toBeFocused();
  await dialog(page).getByRole('textbox', { name: 'Name', exact: true }).fill('Test camel ride');
  await dialog(page).getByRole('textbox', { name: 'Price (AED)' }).fill('45');
  await dialog(page).getByRole('button', { name: 'Save extra' }).click();
  await expect(rows(page)).toHaveCount(2);
  await expect(capacity).toHaveValue('33');
  await expect(page.getByRole('region', { name: 'Unsaved changes' })).toBeVisible();
});

test('a failed switch says so and changes nothing', async ({ page }) => {
  await openExtras(page);
  await setState(page, 'error');
  const onSale = page.getByRole('checkbox', { name: 'Test quad bike is on sale' });
  await onSale.click();
  await expect(page.getByRole('tabpanel').getByRole('alert')).toBeVisible();
  await expect(onSale).toBeChecked();
  await setState(page, 'normal');
});

test('a very long name without spaces stays inside the page', async ({ page }) => {
  await openExtras(page);
  await page.getByRole('button', { name: 'Add extra' }).click();
  const long = 'x'.repeat(160);
  await dialog(page).getByRole('textbox', { name: 'Name', exact: true }).fill(long);
  await dialog(page).getByRole('textbox', { name: 'Price (AED)' }).fill('45');
  await dialog(page).getByRole('button', { name: 'Save extra' }).click();
  await expect(rows(page)).toHaveCount(2);
  await assertNoOverflow(page, 'long extra name');
  const edit = page.getByRole('button', { name: `Edit ${long}` });
  await edit.scrollIntoViewIfNeeded();
  // Not exactly 1: a table's column widths can leave a fraction of a pixel.
  await expect(edit).toBeInViewport({ ratio: 0.99 });
});
