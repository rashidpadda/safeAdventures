import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** Packages and base prices of a tour, on sample data. */
const saveBar = (page: Page) => page.getByRole('region', { name: 'Unsaved changes' });
const card = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const save = async (page: Page) => {
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(saveBar(page)).toHaveCount(0);
};

async function openPricing(page: Page) {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/products');
  await page.getByRole('link', { name: 'Test Evening Safari' }).click();
  await page.getByRole('tab', { name: 'Pricing' }).click();
  await expect(card(page, 'Standard')).toBeVisible();
}
const reopen = async (page: Page) => {
  await page.getByRole('link', { name: 'Tours and pricing' }).first().click();
  await page.getByRole('link', { name: 'Test Evening Safari' }).click();
  await page.getByRole('tab', { name: 'Pricing' }).click();
};

test('the tab shows each package, fits the screen and passes axe', async ({ page }) => {
  await openPricing(page);
  await expect(card(page, 'Standard').getByRole('textbox', { name: 'Adult' })).toHaveValue(
    '129.00',
  );
  await expect(card(page, 'Private').getByRole('textbox', { name: 'Per vehicle' })).toHaveValue(
    '258.00',
  );
  await assertNoOverflow(page, 'tour pricing');
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`),
  ).toEqual([]);
});

test('a price is saved to the fils and moves the "from" price', async ({ page }) => {
  await openPricing(page);
  await card(page, 'Standard').getByRole('textbox', { name: 'Adult' }).fill('100.29');
  await expect(page.getByText('Website "from" price: AED 100.29')).toBeVisible();
  await expect(saveBar(page)).toContainText('1 unsaved change: Package: Standard');
  await save(page);
  await reopen(page);
  await expect(card(page, 'Standard').getByRole('textbox', { name: 'Adult' })).toHaveValue(
    '100.29',
  );
  await expect(page.getByRole('main')).toContainText('From AED 100.29');
});

test('bad values are explained, and nothing at all is sent', async ({ page }) => {
  await openPricing(page);
  await card(page, 'Standard').getByRole('textbox', { name: 'Adult' }).fill('12.345');
  await card(page, 'Private').getByRole('spinbutton', { name: 'Most guests' }).fill('0');
  await page.getByRole('tab', { name: 'Details' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Test Sunset Safari');
  await saveBar(page).getByRole('button', { name: 'Save' }).click();
  await expect(saveBar(page)).toContainText('Fix Package: Standard, Package: Private');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Test Evening Safari');
});

test('a package is taken off sale, and discard restores', async ({ page }) => {
  await openPricing(page);
  const offered = card(page, 'Private').getByRole('checkbox', { name: 'Offered on the website' });
  await offered.uncheck();
  await saveBar(page).getByRole('button', { name: 'Discard' }).click();
  await expect(offered).toBeChecked();
  await offered.uncheck();
  await save(page);
  await reopen(page);
  await expect(offered).not.toBeChecked();
});

test('a package is added from its own dialog, and the page draft stays', async ({ page }) => {
  await openPricing(page);
  await card(page, 'Standard').getByRole('textbox', { name: 'Adult' }).fill('130');
  await page.getByRole('button', { name: 'Add package' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a package' });
  await dialog.getByRole('button', { name: 'Add package' }).click();
  await expect(dialog.getByText('Enter the package name in English.')).toBeVisible();
  await dialog.getByRole('textbox', { name: 'Package name' }).fill('Test Sunset');
  await dialog.getByRole('textbox', { name: 'Departure times' }).fill('17:00');
  await dialog.getByRole('spinbutton', { name: 'Capacity per departure' }).fill('20');
  await dialog.getByRole('textbox', { name: 'Adult' }).fill('99.50');
  await assertNoOverflow(page, 'new package dialog');
  await dialog.getByRole('button', { name: 'Add package' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(card(page, 'Test Sunset')).toBeVisible();
  await expect(card(page, 'Standard').getByRole('textbox', { name: 'Adult' })).toHaveValue('130');
  await expect(saveBar(page)).toContainText('1 unsaved change: Package: Standard');
  await expect(page.getByText('Website "from" price: AED 99.50')).toBeVisible();
});

test('a package that cannot be added says so and keeps what was typed', async ({ page }) => {
  await openPricing(page);
  await page.getByRole('button', { name: 'Add package' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a package' });
  await dialog.getByRole('textbox', { name: 'Package name' }).fill('Test Sunset');
  await dialog.getByRole('textbox', { name: 'Departure times' }).fill('17:00');
  await dialog.getByRole('spinbutton', { name: 'Capacity per departure' }).fill('20');
  await dialog.getByRole('textbox', { name: 'Adult' }).fill('99');
  await page.evaluate(() => localStorage.setItem('sa_mock_state', 'error'));
  await dialog.getByRole('button', { name: 'Add package' }).click();
  await expect(dialog.getByRole('alert').last()).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: 'Package name' })).toHaveValue('Test Sunset');
});
