import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, assertTapTargets, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** The AdminBookingMobile board: these run at 390 whatever the project's own width is. */
test.use({ viewport: { width: 390, height: 844 } });

async function open(page: Page, number: number) {
  await signInAsStaff(page);
  await gotoLocale(page, `/admin/bookings/${number.toString(16).padStart(24, '0')}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

test('the guest leads the screen, with the ways to reach them', async ({ page }) => {
  await open(page, 1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Test Guest 01');
  await expect(page.getByText('SA-TEST0001', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'WhatsApp guest' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Call' }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Resend voucher' })).toBeVisible();
  const headings = await page.getByRole('heading', { level: 2 }).allTextContents();
  expect(headings).toEqual([
    'Guest',
    'Trips',
    'Guests',
    'Payment',
    'Cancellation',
    'Activity and notes',
  ]);
});

test('it fits the phone, every control can be tapped, and it passes axe', async ({ page }) => {
  for (const number of [1, 9]) {
    await open(page, number);
    await assertNoOverflow(page, `booking ${number} at 390`);
    await assertTapTargets(page, 'main');
  }
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => violation.id),
  ).toEqual([]);
});

test('only the latest activity shows until it is asked for', async ({ page }) => {
  await open(page, 1);
  for (const text of ['First', 'Second', 'Third']) {
    await page.getByLabel('Internal note').fill(`${text} extra note`);
    await page.getByRole('button', { name: 'Add note' }).click();
    await expect(page.getByLabel('Internal note')).toHaveValue('');
  }
  await expect(page.getByText('Sample note')).toHaveCount(0);
  await page.getByRole('button', { name: 'All activity and notes' }).click();
  await expect(page.getByText('Sample note')).toBeVisible();
});

test('the list scrolls its table inside the screen', async ({ page }) => {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/bookings');
  await expect(page.getByRole('table')).toBeVisible();
  await assertNoOverflow(page, 'bookings list at 390');
});
