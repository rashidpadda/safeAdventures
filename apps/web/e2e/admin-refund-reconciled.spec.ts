import { expect, test, type Page, type Route } from '@playwright/test';
import { formatMoney } from '@safeadventures/shared';
import { paidBooking } from './booking-answers';
import { gotoLocale } from './helpers';
import { staffProfile } from './staff-profile';

/**
 * S1 on screen: a request answered REFUND_RECONCILED (an earlier refund has just been confirmed,
 * nothing new sent) must never lead to "no refund was recorded" and a second send of it.
 */
const money = (minor: number) => formatMoney(minor, 'AED', 'en');
const CONFIRMED = `An earlier refund of ${money(300)} has just been confirmed. Nothing new was sent.`;
const refused = (route: Route) =>
  route.fulfill({ status: 409, json: { statusCode: 409, code: 'REFUND_RECONCILED' } });

async function asStaff(page: Page, admin: (path: string, route: Route) => unknown) {
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
  await page.route('**/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/v1/me') {
      const profile = { id: '64b000000000000000000001', name: 'Test Staff 01', role: 'admin' };
      return route.fulfill({ json: { ...profile, email: 'staff01@example.test' } });
    }
    if (path === '/v1/admin/me') return route.fulfill({ json: staffProfile() });
    return admin(path, route);
  });
}

/** One payment of AED 8.99 with 3.00 still pending, until the refused request has confirmed it. */
async function openPayments(page: Page) {
  const sent: { amountMinor: number; idempotencyKey: string }[] = [];
  let isConfirmed = false;
  const row = () => ({
    id: '64b000000000000000000101',
    createdAt: '2027-01-02T10:00:00.000Z',
    orderId: paidBooking.id,
    reference: 'SA-TEST1',
    guestName: 'Test Guest',
    provider: 'stripe',
    type: 'payment',
    currency: 'AED',
    amountMinor: 899,
    status: isConfirmed ? 'partially_refunded' : 'paid',
    refundableMinor: 599,
    refundedMinor: isConfirmed ? 300 : 0,
    pendingRefundMinor: isConfirmed ? 0 : 300,
  });
  await asStaff(page, (path, route) => {
    if (path.endsWith('/refunds')) {
      sent.push(route.request().postDataJSON());
      isConfirmed = true;
      return refused(route);
    }
    const totals = { collectedMinor: 899, refundedMinor: 0, dueMinor: 0 };
    return route.fulfill({ json: { items: [row()], total: 1, page: 1, pageSize: 25, totals } });
  });
  await gotoLocale(page, '/admin/payments');
  return sent;
}

test('payments: says the earlier refund was confirmed, and sends nothing by itself', async ({
  page,
}) => {
  const sent = await openPayments(page);
  await page.getByRole('button', { name: 'Refund SA-TEST1' }).filter({ visible: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Refund SA-TEST1' });
  await dialog.getByRole('textbox', { name: 'Amount (AED)' }).fill('3');
  await dialog.getByRole('textbox', { name: 'Reason' }).fill('Late pickup');
  await dialog.getByRole('button', { name: 'Review refund' }).click();
  await dialog.getByRole('button', { name: `Refund ${money(300)}` }).click();

  await expect(dialog).toContainText(CONFIRMED);
  await expect(dialog).not.toContainText('No refund was recorded');
  await expect(dialog).not.toContainText('could not confirm');
  // The old amount is gone, so another refund takes typing and a new confirm.
  await expect(dialog.getByRole('textbox', { name: 'Amount (AED)' })).toHaveValue('');
  expect(sent).toHaveLength(1);

  await dialog.getByRole('textbox', { name: 'Amount (AED)' }).fill('3');
  await dialog.getByRole('button', { name: 'Review refund' }).click();
  await dialog.getByRole('button', { name: `Refund ${money(300)}` }).click();
  await expect.poll(() => sent.length).toBe(2);
  expect(sent[1]!.idempotencyKey).not.toBe(sent[0]!.idempotencyKey);
});

test('booking: the cancel dialog says the same, and shows the new figures', async ({ page }) => {
  let isConfirmed = false;
  let asked = 0;
  await asStaff(page, (path, route) => {
    if (path.endsWith('/cancel')) {
      asked += 1;
      isConfirmed = true;
      return refused(route);
    }
    const order = isConfirmed
      ? { ...paidBooking, refundedMinor: 300 }
      : { ...paidBooking, pendingRefundMinor: 300 };
    return path === `/v1/admin/orders/${paidBooking.id}`
      ? route.fulfill({ json: order })
      : route.fulfill({ status: 404, json: {} });
  });
  await gotoLocale(page, `/admin/bookings/${paidBooking.id}`);
  await page.getByRole('button', { name: 'Cancel booking and refund' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: /Everything that can be refunded/ }).check();
  await dialog.getByLabel('Reason').fill('Guest asked');
  await dialog.getByRole('button', { name: 'Yes, cancel booking' }).click();

  await expect(page.getByRole('status').filter({ hasText: CONFIRMED })).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText('Refund pending confirmation');
  expect(asked).toBe(1);
});
