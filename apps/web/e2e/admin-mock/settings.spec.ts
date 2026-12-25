import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** Business settings, on a sample document. */
const bar = (page: Page) => page.getByRole('region', { name: 'Unsaved changes' });
const box = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
const setState = (page: Page, state: string) =>
  page.evaluate((value) => localStorage.setItem('sa_mock_state', value), state);

async function openSettings(page: Page) {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/settings');
  await expect(box(page, 'Legal name')).toHaveValue('Test Adventures LLC');
}

test('missing details are named, and saving them clears the note', async ({ page }) => {
  await openSettings(page);
  const missing = page.getByRole('status').filter({ hasText: 'still missing' });
  await expect(missing).toContainText('Trade licence number');
  await box(page, 'Trade licence number').fill('TEST-1');
  await box(page, 'DTCM operator licence').fill('TEST-2');
  await box(page, 'VAT number (TRN)').fill('TEST-3');
  await box(page, 'Office address in English').fill('Test Street 1');
  await bar(page).getByRole('button', { name: 'Save' }).click();
  await expect(bar(page)).toHaveCount(0);
  await expect(missing).toHaveCount(0);
  await expect(box(page, 'Trade licence number')).toHaveValue('TEST-1');
  await expect(page.getByRole('list', { name: 'Changes' })).toContainText('Test Staff 01');
  await expect(page.getByRole('link', { name: 'Other website settings' })).toHaveAttribute(
    'href',
    '/en/admin/settings/website',
  );
  await assertNoOverflow(page, 'settings');
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`),
  ).toEqual([]);
});

test('pausing online booking asks first', async ({ page }) => {
  await openSettings(page);
  const pause = page.getByRole('checkbox', { name: 'Pause online booking' });
  await pause.check();
  await bar(page).getByRole('button', { name: 'Save' }).click();
  const confirm = page.getByRole('dialog', { name: 'Stop all online bookings?' });
  await confirm.getByRole('button', { name: 'Keep booking open' }).click();
  await expect(bar(page)).toBeVisible();
  await bar(page).getByRole('button', { name: 'Save' }).click();
  await confirm.getByRole('button', { name: 'Stop online bookings' }).click();
  await expect(bar(page)).toHaveCount(0);
  await expect(pause).toBeChecked();
});

test('a wrong address is explained, a failed save keeps what was typed', async ({ page }) => {
  await openSettings(page);
  await box(page, 'Email').fill('not an address');
  await bar(page).getByRole('button', { name: 'Save' }).click();
  await expect(box(page, 'Email')).toHaveAttribute('aria-invalid', 'true');
  await box(page, 'Email').fill('new@example.test');
  await setState(page, 'error');
  await bar(page).getByRole('button', { name: 'Save' }).click();
  await expect(bar(page).getByRole('alert')).toBeVisible();
  await expect(box(page, 'Email')).toHaveValue('new@example.test');
  await setState(page, 'normal');
  await bar(page).getByRole('button', { name: 'Discard' }).click();
  await expect(box(page, 'Email')).toHaveValue('hello@example.test');
});

test('only an owner sees the settings', async ({ page }) => {
  await signInAsStaff(page, undefined, 'admin');
  await gotoLocale(page, '/admin/settings');
  await expect(page.getByText('No access')).toBeVisible();
});

test('sample settings are not said to reach the website', async ({ page }) => {
  await openSettings(page);
  await expect(page.getByText(/Saved changes show on the website/)).toHaveCount(0);
});

test('a refused box is named in the bar and takes the focus', async ({ page }) => {
  await openSettings(page);
  await box(page, 'WhatsApp number').fill('+971 50');
  await box(page, 'Email').fill('not an address');
  await box(page, 'Legal name').fill('Test Adventures Two');
  await bar(page).getByRole('button', { name: 'Save' }).click();
  await expect(bar(page).getByRole('alert')).toContainText('WhatsApp number, Email');
  await expect(box(page, 'WhatsApp number')).toBeFocused();
  await expect(box(page, 'WhatsApp number')).toBeInViewport();
});

test.describe('at desktop width', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('the changes stand in a column beside the form, as on the board', async ({ page }) => {
    await openSettings(page);
    const company = await page.getByRole('heading', { name: 'Company' }).boundingBox();
    const changes = await page.getByRole('heading', { name: 'Changes' }).boundingBox();
    expect(company && changes && changes.x > company.x + 400).toBe(true);
    expect(company && changes && Math.abs(changes.y - company.y) < 60).toBe(true);
  });
});
