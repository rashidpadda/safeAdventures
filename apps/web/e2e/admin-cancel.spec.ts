import { expect, test, type Page, type Route } from '@playwright/test';
import { gotoLocale } from './helpers';

/** The old bookings view must only say what the API confirmed about a cancellation. */
const order = {
  id: 'o1',
  reference: 'SA-10001',
  email: 'guest01@example.test',
  status: 'confirmed',
  totalMinor: 12900,
};

async function openBookings(page: Page, cancel: (route: Route) => unknown) {
  const sent: string[] = [];
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
  await page.route('**/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/v1/me') {
      return route.fulfill({
        json: {
          id: '64b000000000000000000001',
          name: 'Test Staff 01',
          email: 'staff01@example.test',
          role: 'admin',
        },
      });
    }
    if (path === '/v1/admin/summary') {
      return route.fulfill({
        json: { bookingsToday: 1, revenueTodayMinor: 12900, topProducts: [] },
      });
    }
    if (path === '/v1/admin/orders') return route.fulfill({ json: [order] });
    if (path === '/v1/admin/orders/o1/cancel') {
      sent.push(path);
      return cancel(route);
    }
    return route.fulfill({ json: {} });
  });
  await gotoLocale(page, '/admin/bookings-classic');
  const row = page.getByRole('listitem').filter({ hasText: order.reference });
  await expect(row).toContainText('confirmed');
  return { row, sent };
}

/** Everything the person does to cancel a booking. */
async function requestCancel(page: Page) {
  await page.getByRole('button', { name: 'Cancel and refund' }).click();
}

const failures = [
  { name: 'refused (409)', status: 409, message: 'This booking was not cancelled.' },
  { name: 'refused (403)', status: 403, message: 'This booking was not cancelled.' },
  { name: 'a server error', status: 500, message: 'We could not confirm the cancellation.' },
];

for (const failure of failures) {
  test(`${failure.name} keeps the old status and says so`, async ({ page }) => {
    const { row } = await openBookings(page, (route) =>
      route.fulfill({ status: failure.status, json: { statusCode: failure.status, message: 'x' } }),
    );
    await requestCancel(page);
    await expect(row.getByRole('alert')).toContainText(failure.message);
    await expect(row).toContainText('confirmed');
    await expect(row).not.toContainText(/refunded/i);
  });
}

test('a network error keeps the old status and says the outcome is unknown', async ({ page }) => {
  const { row } = await openBookings(page, (route) => route.abort('failed'));
  await requestCancel(page);
  await expect(row.getByRole('alert')).toContainText('We could not confirm the cancellation.');
  await expect(row).toContainText('confirmed');
});

test('a refund shows the status and amount the API returned', async ({ page }) => {
  const { row } = await openBookings(page, (route) =>
    route.fulfill({ status: 201, json: { status: 'refunded', refundMinor: 6450 } }),
  );
  await requestCancel(page);
  await expect(row).toContainText('refunded');
  await expect(row.getByRole('status')).toHaveText('Refund: AED 64.50');
});

test('pay on arrival shows cancelled with nothing refunded', async ({ page }) => {
  const { row } = await openBookings(page, (route) =>
    route.fulfill({ status: 201, json: { status: 'cancelled', refundMinor: 0 } }),
  );
  await requestCancel(page);
  await expect(row).toContainText('cancelled');
  await expect(row.getByRole('status')).toHaveText('Refund: AED 0.00');
});

test('the button is disabled while the request is in flight', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const { row, sent } = await openBookings(page, async (route) => {
    await held;
    await route.fulfill({ status: 201, json: { status: 'refunded', refundMinor: 12900 } });
  });
  await requestCancel(page);
  await expect(row.getByRole('button')).toBeDisabled();
  release();
  await expect(row).toContainText('refunded');
  expect(sent).toHaveLength(1);
});
