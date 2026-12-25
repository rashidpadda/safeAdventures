import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** People who booked, on sample data. */
// A table where there is room, a list of cards on a phone; only one of the two is shown.
const rows = (page: Page) =>
  page
    .getByRole('table', { name: 'Customers' })
    .locator('tbody tr')
    .or(page.getByRole('list', { name: 'Customers' }).getByRole('listitem'));
const search = (page: Page) =>
  page.getByRole('searchbox', { name: 'Search by name, email or phone' });

async function openCustomers(page: Page, staffRole?: string) {
  await signInAsStaff(page, undefined, staffRole);
  await gotoLocale(page, '/admin/customers');
  await expect(rows(page).first()).toBeVisible();
}

async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`),
  ).toEqual([]);
}

test('people are searched and filtered, and the search stays out of the address', async ({
  page,
}) => {
  await openCustomers(page);
  await expect(rows(page)).toHaveCount(25);
  await assertNoOverflow(page, 'customers');
  await expectAccessible(page);
  await page.getByRole('tab', { name: 'Returning' }).click();
  await expect(rows(page)).toHaveCount(1);
  await page.getByRole('tab', { name: 'All' }).click();
  await search(page).fill('guest03@');
  await expect(rows(page)).toHaveCount(1);
  expect(page.url()).not.toContain('guest03');
  await search(page).fill('nobody-here');
  await expect(page.getByText('No customers match.')).toBeVisible();
});

test('the list is sorted by next trip, or by spend', async ({ page }) => {
  await openCustomers(page);
  const sort = page.getByRole('combobox', { name: 'Sort' });
  await expect(sort).toHaveValue('nextTrip');
  await expect(rows(page).first()).toContainText('upcoming');
  await sort.selectOption('-spend');
  // Read until the new order has arrived.
  await expect
    .poll(async () => {
      const amounts = (await rows(page).allTextContents()).map((text) =>
        Number(/AED ([\d,.]+)/.exec(text)?.[1]?.replaceAll(',', '')),
      );
      return amounts.every((amount, at) => at === 0 || (amounts[at - 1] ?? 0) >= amount);
    })
    .toBe(true);
});

test('a customer is opened with their bookings, under an address without their email', async ({
  page,
}) => {
  await openCustomers(page);
  await page.getByRole('tab', { name: 'Returning' }).click();
  await expect(rows(page)).toHaveCount(1);
  await rows(page).first().getByRole('link').click();
  await expect(page).toHaveURL(/\/admin\/customers\/[a-f0-9]{64}$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Test Guest 01' })).toBeVisible();
  const bookings = page.getByRole('list', { name: 'Bookings' }).getByRole('listitem');
  await expect(bookings.first().getByRole('link')).toHaveAttribute(
    'href',
    /\/admin\/bookings\/[a-f0-9]{24}$/,
  );
  await assertNoOverflow(page, 'customer');
  await expectAccessible(page);
});

test('the export is downloaded by those who may take customer data out', async ({ page }) => {
  await openCustomers(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  expect((await download).suggestedFilename()).toBe('customers.csv');
  await signInAsStaff(page, undefined, 'finance');
  await gotoLocale(page, '/admin/customers');
  await expect(rows(page).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Export CSV' })).toHaveCount(0);
});

test('the figures above the list count everyone, whatever is searched', async ({ page }) => {
  await openCustomers(page);
  const figures = page.locator('dl').first();
  await expect(figures).toContainText('new this month');
  await expect(figures).toContainText('Average spend per booking');
  await expect(figures).toContainText(/AED [\d,]+\.\d{2}/);
  const before = await figures.innerText();
  await search(page).fill('no such person');
  await expect(page.getByText('No customers match.')).toBeVisible();
  await expect(figures).toHaveText(before, { useInnerText: true });
});
