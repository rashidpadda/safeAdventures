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
