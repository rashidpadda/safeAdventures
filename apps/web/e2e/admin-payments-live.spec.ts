import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { gotoLocale } from './helpers';
import { ADMIN, makeTour, SLOT } from './live-tour';

/**
 * Payments against the real API (BACKEND_PLAN B58). Needs it running with `MONGO_MEMORY=true`
 * and `E2E_API=1`, whose test payment adapter takes the money.
 */

/** A paid booking of one adult (AED 100), made by a guest. */
async function paidBooking(page: Page) {
  const tour = await makeTour(page, 'payments');
  await page.context().clearCookies({ name: /^sa_(access|refresh|guest)/ });
  const api = page.context().request;
  const date = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
  await api.post('/v1/cart/items', {
    data: {
      productId: tour.id,
      variantId: tour.variantId,
      date,
      slot: SLOT,
      pax: { adult: 1, child: 0, infant: 0 },
      addons: [],
    },
  });
  const started = await api.post('/v1/checkout/start', {
    data: {
      contact: { name: 'Money Guest', email: 'money@example.com', phone: '+971501234567' },
      lead: { firstName: 'Money', lastName: 'Guest' },
      otherTravellers: [],
    },
  });
  expect(started.status(), await started.text()).toBe(201);
  const order = await started.json();
  await api.post('/v1/payments/dev/confirm', { data: { paymentId: order.payment.id } });
  expect((await api.post('/v1/auth/login', { data: ADMIN })).ok()).toBe(true);
  return String(order.reference);
}

const rowsOf = (page: Page, reference: string) =>
  page.getByRole('table', { name: 'Payments' }).locator('tbody tr').filter({ hasText: reference });

async function askRefund(page: Page, reference: string, amount: string) {
  const paid = rowsOf(page, reference).filter({ hasText: 'Payment' });
  await paid.getByRole('button', { name: /Refund/ }).click();
  const dialog = page.getByRole('dialog', { name: `Refund ${reference}` });
  await dialog.getByRole('textbox', { name: 'Amount (AED)' }).fill(amount);
  await dialog.getByRole('textbox', { name: 'Reason' }).fill('Late pickup');
  await dialog.getByRole('button', { name: 'Review refund' }).click();
  await dialog.getByRole('button', { name: `Refund AED ${amount}.00` }).click();
  return dialog;
}

test.describe('@api payments on the real API', () => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 1280, 'the table');

  test('part is refunded, a lost answer is checked before trying again, and it exports', async ({
    page,
  }) => {
    await page
      .context()
      .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
    const reference = await paidBooking(page);
    await gotoLocale(page, '/admin/payments');

    await askRefund(page, reference, '10');
    await expect(page.getByRole('status').filter({ hasText: reference })).toContainText(
      'Refunded AED 10.00',
    );
    await expect(rowsOf(page, reference)).toHaveCount(2);
    await expect(rowsOf(page, reference).filter({ hasText: 'Part refunded' })).toHaveCount(1);

    // The refund reaches the API, but its answer never reaches the screen.
    await page.route('**/v1/admin/orders/*/refunds', async (route) => {
      await route.fetch();
      await route.abort();
    });
    const dialog = await askRefund(page, reference, '20');
    await expect(dialog.getByRole('alert')).toContainText('could not confirm');
    await dialog.getByRole('button', { name: 'Reload payments' }).click();
    await expect(dialog).toContainText('A refund was recorded. AED 70.00 is left to refund.');
    await page.unroute('**/v1/admin/orders/*/refunds');
    await page.keyboard.press('Escape');
    await expect(rowsOf(page, reference)).toHaveCount(3);

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: /Export|CSV/ }).click();
    const csv = readFileSync(await (await download).path(), 'utf8');
    expect(csv).toContain(`"${reference}","Money Guest","dev","refund","-20.00","-0.95"`);
  });
});
