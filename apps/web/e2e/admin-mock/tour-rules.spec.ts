import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** Season and day rules of a tour's packages, on sample data. */
// A table where there is room, a list of cards on a phone; only one of the two is shown.
const rows = (page: Page) =>
  page
    .getByRole('table', { name: 'Price rules' })
    .locator('tbody tr')
    .or(page.getByRole('list', { name: 'Price rules' }).getByRole('listitem'));
const dialog = (page: Page) => page.getByRole('dialog', { name: /price rule/ });
const setState = (page: Page, state: string) =>
  page.evaluate((value) => localStorage.setItem('sa_mock_state', value), state);

async function openRules(page: Page) {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/products');
  await page.getByRole('link', { name: 'Test Evening Safari' }).click();
  await page.getByRole('tab', { name: 'Pricing' }).click();
  await expect(page.getByText('No rules yet.')).toBeVisible();
}

async function addRule(page: Page, amount: string) {
  await page.getByRole('button', { name: 'Add rule' }).click();
  await dialog(page).getByRole('textbox', { name: 'Amount (AED) or percent' }).fill(amount);
  await dialog(page).getByRole('checkbox', { name: 'Fri' }).check();
  await dialog(page).getByRole('button', { name: 'Save rule' }).click();
  await expect(dialog(page)).toHaveCount(0);
}

test('a rule is added, edited, switched off and deleted', async ({ page }) => {
  await openRules(page);
  await addRule(page, '149.50');
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText('Adult · Standard');
  await expect(rows(page)).toContainText('Fri');
  await expect(rows(page)).toContainText('AED 149.50');
  await expect(rows(page)).toContainText('Running');
  await assertNoOverflow(page, 'price rules');
  // Nothing to do with a rule is left off screen.
  for (const control of [/^Edit Adult/, /^Delete Adult/]) {
    await expect(page.getByRole('button', { name: control })).toBeInViewport({ ratio: 1 });
  }
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`),
  ).toEqual([]);

  await page.getByRole('button', { name: /^Edit Adult/ }).click();
  await dialog(page).getByRole('combobox', { name: 'Change the price' }).selectOption('percent');
  await dialog(page).getByRole('textbox', { name: 'Amount (AED) or percent' }).fill('-10');
  await dialog(page).getByRole('button', { name: 'Save rule' }).click();
  await expect(rows(page)).toContainText('−10%');

  // The box follows the saved rule, so it clears once the save is done.
  const onBox = page.getByRole('checkbox', { name: /^Adult · Standard.* is on$/ });
  await onBox.focus();
  await page.keyboard.press('Space');
  await expect(onBox).not.toBeChecked();
  await expect(onBox).toBeFocused();
  await expect(rows(page)).toContainText('Off');

  await page.getByRole('button', { name: /^Delete Adult/ }).click();
  const confirm = page.getByRole('dialog', { name: 'Delete this price rule?' });
  await confirm.getByRole('button', { name: 'Keep it' }).click();
  await expect(rows(page)).toHaveCount(1);
  await page.getByRole('button', { name: /^Delete Adult/ }).click();
  await confirm.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('No rules yet.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add rule' })).toBeFocused();
});

test('bad boxes are explained, and the page draft is untouched', async ({ page }) => {
  await openRules(page);
  const capacity = page.getByRole('spinbutton', { name: 'Capacity per departure' }).first();
  await capacity.fill('33');
  await page.getByRole('button', { name: 'Add rule' }).click();
  await dialog(page).getByRole('button', { name: 'Save rule' }).click();
  await expect(dialog(page).getByText('Give an amount like 129.50')).toBeVisible();
  await dialog(page).getByRole('textbox', { name: 'Amount (AED) or percent' }).fill('100');
  await dialog(page).getByRole('button', { name: 'Save rule' }).click();
  await expect(rows(page)).toHaveCount(1);
  await expect(capacity).toHaveValue('33');
  await expect(page.getByRole('region', { name: 'Unsaved changes' })).toBeVisible();
});

test('a failed switch or delete says so and changes nothing', async ({ page }) => {
  await openRules(page);
  await addRule(page, '100');
  await setState(page, 'error');
  await page.getByRole('checkbox', { name: / is on$/ }).click();
  await expect(page.getByRole('tabpanel').getByRole('alert')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: / is on$/ })).toBeChecked();
  await page.getByRole('button', { name: /^Delete Adult/ }).click();
  const confirm = page.getByRole('dialog', { name: 'Delete this price rule?' });
  await confirm.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(confirm.getByRole('alert')).toBeVisible();
  await setState(page, 'normal');
});
