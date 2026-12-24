import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** Sample orders have predictable ids: the first is ...001. */
const idOf = (number: number) => number.toString(16).padStart(24, '0');
const section = (page: Page, name: string) => page.getByRole('region', { name, exact: true });

async function open(page: Page, number: number) {
  await signInAsStaff(page);
  await gotoLocale(page, `/admin/bookings/${idOf(number)}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/SA-TEST00/);
}

async function expectAccessible(page: Page, label: string) {
  await assertNoOverflow(page, label);
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`),
  ).toEqual([]);
}

test('a booking opens from the list and shows what was booked and paid', async ({ page }) => {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin/bookings');
  await page.getByRole('link', { name: 'SA-TEST0001' }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/bookings/${idOf(1)}$`));
  await expect(page.getByText('Sample data.')).toBeVisible();
  await expect(page.getByText('2 trips · 3 guests')).toBeVisible();
  const trips = section(page, 'Trips');
  await expect(trips).toContainText('2 Adult × AED 129.00');
  await expect(trips).toContainText('Free cancellation until');
  await expect(section(page, 'Guests')).toContainText('Lead guest');
  await expect(section(page, 'Guests')).toContainText('Child seat, please');
  await expect(section(page, 'Payment')).toContainText('Can still be refunded');
  await expect(section(page, 'Activity and notes')).toContainText('Sample note');
  await expect(page.getByRole('link', { name: 'WhatsApp guest' })).toHaveAttribute(
    'href',
    'https://wa.me/000000000001',
  );
  for (const name of [/invoice/i, /change date/i, /assign/i, /edit guests/i]) {
    await expect(page.getByRole('button', { name })).toHaveCount(0);
  }
  await expectAccessible(page, 'booking detail');
});

test('an older order without price lines says so instead of working them out', async ({ page }) => {
  await open(page, 7);
  await expect(section(page, 'Trips')).toContainText('price breakdown was not stored');
  await expect(section(page, 'Trips')).not.toContainText('×');
});

test('a refunded booking offers no refundable amount and gives its reason', async ({ page }) => {
  await open(page, 6);
  await expect(section(page, 'Payment')).toContainText('Refunded');
  await expect(section(page, 'Payment')).not.toContainText('Can still be refunded');
  await expect(section(page, 'Cancellation')).toContainText('Sample reason');
});

test('very long and Arabic details stay inside the screen', async ({ page }) => {
  for (const number of [9, 10]) {
    await open(page, number);
    await expectAccessible(page, `booking ${number}`);
  }
  await expect(page.getByText('ضيف تجريبي').first()).toBeVisible();
});

test('an address that matches no booking says so', async ({ page }) => {
  await signInAsStaff(page);
  await gotoLocale(page, `/admin/bookings/${'f'.repeat(24)}`);
  await expect(page.getByText('Booking not found')).toBeVisible();
});

for (const { state, text } of [
  { state: 'loading', text: 'Loading…' },
  { state: 'error', text: 'This could not be loaded' },
  { state: 'forbidden', text: 'No access' },
]) {
  test(`the ${state} state is shown`, async ({ page }) => {
    await signInAsStaff(page, state);
    await gotoLocale(page, `/admin/bookings/${idOf(1)}`);
    await expect(page.getByRole('main')).toContainText(text);
    await expect(page.getByRole('heading', { name: 'Trips' })).toHaveCount(0);
  });
}
