import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

const table = (page: Page) => page.getByRole('table', { name: 'Bookings' });
const references = (page: Page) => table(page).locator('tbody th a');

async function open(page: Page, query = '') {
  await signInAsStaff(page);
  await gotoLocale(page, `/admin/bookings${query}`);
  await expect(table(page)).toBeVisible();
}

test('the list is marked as sample data, fits the screen and passes axe', async ({ page }) => {
  await open(page);
  await expect(
    page.getByText('Changes here are not saved and do not touch real records.'),
  ).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Bookings' })).toBeVisible();
  await expect(page.getByText('36 bookings')).toBeVisible();
  await expect(references(page)).toHaveCount(25);
  await expect(page.getByRole('tab', { name: /^All 36$/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  // Nothing without a backend is drawn.
  for (const name of [/new booking/i, /invoice/i, /assign vehicle/i]) {
    await expect(page.getByRole('button', { name })).toHaveCount(0);
  }
  await expect(page.getByText('Saved changes show on the website')).toHaveCount(0);
  await assertNoOverflow(page, 'bookings list');
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`),
  ).toEqual([]);
});

test('a tab is kept in the address: reload keeps it and back leaves it', async ({ page }) => {
  await open(page);
  await page.getByRole('tab', { name: /Pending payment/ }).click();
  await expect(page).toHaveURL(/\?tab=pending$/);
  await expect(references(page)).toHaveText(['SA-TEST0003']);
  await page.reload();
  await expect(page.getByRole('tab', { name: /Pending payment/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(references(page)).toHaveText(['SA-TEST0003']);
  await page.goBack();
  await expect(references(page)).toHaveCount(25);
});

test('search narrows the list and the counts, and says when nothing matches', async ({ page }) => {
  await open(page);
  const search = page.getByRole('searchbox');
  await search.fill('SA-TEST0002');
  await expect(page).toHaveURL(/q=SA-TEST0002/);
  await expect(references(page)).toHaveText(['SA-TEST0002']);
  await expect(page.getByRole('tab', { name: /^All 1$/ })).toBeVisible();
  await expect(table(page)).toContainText('Pay on the day');
  await search.fill('nobody at all');
  await expect(page.getByText('No bookings match')).toBeVisible();
});

test('pages, sort and dates are in the address', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Page 2' }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(references(page)).toHaveCount(11);
  await page.getByLabel('Sort').selectOption('bookedAt');
  // A change of filter starts again at the first page.
  await expect(page).toHaveURL(/\?sort=bookedAt$/);
  await expect(references(page).first()).toHaveText('SA-TEST0036');
  await page.getByLabel('Trip from').fill('2000-01-01');
  await expect(page).toHaveURL(/tripFrom=2000-01-01/);
});

test('the export file holds every match', async ({ page }) => {
  await open(page, '?tab=pending');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  const csv = await readFile(await (await download).path(), 'utf8');
  expect(csv).toContain('SA-TEST0003');
  expect(csv.trim().split('\r\n')).toHaveLength(2);
  await expect(page.getByText('The file was made from sample data.')).toBeVisible();
});

const states = [
  { state: 'loading', text: 'Loading…' },
  { state: 'empty', text: 'No bookings match' },
  { state: 'error', text: 'This could not be loaded' },
  { state: 'forbidden', text: 'No access' },
];

for (const { state, text } of states) {
  test(`the ${state} state is shown`, async ({ page }) => {
    await signInAsStaff(page, state);
    await gotoLocale(page, '/admin/bookings');
    await expect(page.getByRole('tabpanel')).toContainText(text);
    await expect(table(page)).toHaveCount(0);
  });
}

test('a session that ended goes to log in, with the way back', async ({ page }) => {
  await signInAsStaff(page, 'signedOut');
  // A session that ended also answers 401 on the login page, or it would send us straight back.
  await page.route('**/v1/me', (route) =>
    page.url().includes('/login') ? route.fulfill({ status: 401, json: {} }) : route.fallback(),
  );
  await page.goto('/en/admin/bookings?tab=pending');
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Fbookings%3Ftab%3Dpending$/);
});
