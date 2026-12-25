import { expect, test, type Page } from '@playwright/test';
import { gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** One test per defect the Tester reproduced in the bookings screens. */
const idOf = (number: number) => number.toString(16).padStart(24, '0');

async function openBooking(page: Page, number: number) {
  await signInAsStaff(page);
  await gotoLocale(page, `/admin/bookings/${idOf(number)}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

test('pay on arrival: nothing was paid, so no refund is offered or described', async ({ page }) => {
  await openBooking(page, 2);
  await expect(page.getByRole('button', { name: 'Cancel booking and refund' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Cancel booking', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('No payment has been received yet');
  await expect(dialog).not.toContainText('happens to the money');
});

test('search keeps the space between two words while typing', async ({ page }) => {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/bookings');
  const search = page.getByRole('searchbox');
  await search.pressSequentially('Test ');
  await expect(page).toHaveURL(/q=Test/);
  await search.pressSequentially('Guest 02');
  await expect(search).toHaveValue('Test Guest 02');
});

test('a cancellation in flight cannot be dismissed, so its failure is seen', async ({ page }) => {
  await openBooking(page, 1);
  await page.getByRole('button', { name: 'Cancel booking and refund' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: /Nothing/ }).check();
  await dialog.getByLabel('Reason').fill('x');
  await page.evaluate(() => localStorage.setItem('sa_mock_state', 'error'));
  await dialog.getByRole('button', { name: 'Yes, cancel booking' }).click();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Keep booking' })).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeDisabled();
  await expect(dialog.getByRole('alert')).toContainText('could not confirm');
  await expect(dialog.getByRole('button', { name: 'Keep booking' })).toBeEnabled();
});

test('a page number past the end shows the last page', async ({ page }) => {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/bookings?page=99');
  await expect(page).toHaveURL(/page=2$/);
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(11);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the guest is named once, with one row of actions and a contact card', async ({ page }) => {
    await openBooking(page, 1);
    await expect(page.getByText('Test Guest 01', { exact: true })).toHaveCount(2); // heading, traveller list
    await expect(page.getByRole('link', { name: 'Call' })).toHaveCount(1);
    const buttons = [
      page.getByRole('link', { name: 'WhatsApp guest' }),
      page.getByRole('link', { name: 'Call' }),
      page.getByRole('button', { name: 'Resend voucher' }),
    ];
    const tops = await Promise.all(buttons.map(async (b) => (await b.boundingBox())?.y));
    expect(new Set(tops.map((top) => Math.round(top ?? -1))).size).toBe(1);
    // The narrow column must not squash the icons.
    const icon = page.getByRole('link', { name: 'WhatsApp guest' }).locator('svg');
    expect((await icon.boundingBox())?.width).toBe(16);
    const card = page.getByRole('region', { name: 'Guest', exact: true });
    for (const label of ['Phone', 'Email', 'Pickup hotel']) await expect(card).toContainText(label);
    await expect(card).toContainText('Test Hotel 01');
  });
});

test('reversed trip dates never leave the boxes and the address disagreeing', async ({ page }) => {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/bookings');
  await page.getByLabel('Trip to').fill('2027-01-05');
  await page.getByLabel('Trip from').fill('2027-01-20');
  await expect(page).toHaveURL(/tripFrom=2027-01-20&tripTo=2027-01-20/);
  await expect(page.getByLabel('Trip to')).toHaveValue('2027-01-20');
});

test('price lines read naturally, and the reference can be copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openBooking(page, 1);
  const trips = page.getByRole('region', { name: 'Trips' });
  await expect(trips).toContainText('2 adults × AED 129.00');
  await expect(trips).toContainText('1 child × AED 99.00');
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('SA-TEST0001');
  await page.getByRole('button', { name: 'Copy reference' }).click();
  await expect(page.getByText('Copied')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('SA-TEST0001');
});
