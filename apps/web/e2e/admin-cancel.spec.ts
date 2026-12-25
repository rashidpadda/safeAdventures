import { expect, test, type Page, type Route } from '@playwright/test';
import { formatMoney, refundableMinorOf } from '@safeadventures/shared';
import { paidBooking } from './booking-answers';
import { gotoLocale } from './helpers';
import { staffProfile } from './staff-profile';

/**
 * The cancel dialog of a normal build, with the API's answers substituted: it must only say what
 * the API confirmed. A real partial cancel is in `admin-bookings-live.spec.ts`.
 */
const bookingPath = `/v1/admin/orders/${paidBooking.id}`;
const header = (page: Page) => page.getByRole('heading', { level: 1 }).locator('..');
const opener = (page: Page) => page.getByRole('button', { name: 'Cancel booking and refund' });

async function openBooking(page: Page, cancel: (route: Route) => unknown) {
  const sent: unknown[] = [];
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
    if (path === bookingPath) return route.fulfill({ json: paidBooking });
    if (path === `${bookingPath}/cancel`) {
      sent.push(route.request().postDataJSON());
      return cancel(route);
    }
    return route.fulfill({ status: 404, json: {} });
  });
  await gotoLocale(page, `/admin/bookings/${paidBooking.id}`);
  await expect(opener(page)).toBeVisible();
  return { sent, before: await header(page).innerText() };
}

/** Everything a person does to ask for a full refund. Returns the dialog. */
async function askToCancel(page: Page) {
  await opener(page).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: /Everything that can be refunded/ }).check();
  await dialog.getByLabel('Reason').fill('Guest asked');
  await dialog.getByRole('button', { name: 'Yes, cancel booking' }).click();
  return dialog;
}

const answer = (status: number, code: string) => (route: Route) =>
  route.fulfill({ status, json: { statusCode: status, code, message: code } });

const failures = [
  {
    name: 'a refusal (409)',
    cancel: answer(409, 'SOMETHING_ELSE'),
    words: 'This was refused. Nothing was changed.',
  },
  {
    name: 'more than can be refunded (409)',
    cancel: answer(409, 'REFUND_TOO_HIGH'),
    words: 'That is more than can still be refunded. Nothing was changed.',
  },
  {
    name: 'a role that may not (403)',
    cancel: answer(403, 'FORBIDDEN'),
    words: 'Your role does not allow this.',
  },
  {
    name: 'a server error',
    cancel: answer(500, 'INTERNAL'),
    words: 'We could not confirm that this happened.',
  },
  {
    name: 'a network failure',
    cancel: (route: Route) => route.abort('failed'),
    words: 'We could not confirm that this happened.',
  },
];

failures.push(
  {
    name: 'another cancel under way (409)',
    cancel: answer(409, 'CANCEL_IN_PROGRESS'),
    words: 'Another cancellation of this booking is under way.',
  },
  {
    name: 'a provider that did not send (409)',
    cancel: answer(409, 'PROVIDER_FAILED'),
    words: 'The payment provider did not send the refund. Nothing was changed.',
  },
);

for (const failure of failures) {
  test(`${failure.name} is worded and the booking is shown unchanged`, async ({ page }) => {
    const { before } = await openBooking(page, failure.cancel);

    const dialog = await askToCancel(page);

    await expect(dialog.getByRole('alert')).toContainText(failure.words);
    // The keyboard is not dropped behind the dialog: it lands on what was said.
    await expect(dialog.getByRole('alert')).toBeFocused();
    await expect(page.getByRole('status').filter({ hasText: 'Cancelled.' })).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Keep booking' }).click();
    expect(await header(page).innerText()).toBe(before);
    await expect(opener(page)).toBeFocused();
  });
}

test('the refundable amount is named before anything is confirmed', async ({ page }) => {
  const { sent } = await openBooking(page, (route) => route.abort());

  await opener(page).click();

  const amount = formatMoney(refundableMinorOf(paidBooking), 'AED', 'en');
  await expect(page.getByRole('dialog')).toContainText(
    `Everything that can be refunded (${amount})`,
  );
  await expect(page.getByRole('button', { name: 'Yes, cancel booking' })).toBeDisabled();
  expect(sent).toHaveLength(0);
});

for (const dismissal of ['Escape', 'Close', 'Keep booking']) {
  test(`dismissing with ${dismissal} sends nothing and returns focus`, async ({ page }) => {
    const { sent } = await openBooking(page, (route) => route.abort());
    await opener(page).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Reason').fill('Guest asked');

    if (dismissal === 'Escape') await page.keyboard.press('Escape');
    else await dialog.getByRole('button', { name: dismissal }).click();

    await expect(dialog).toHaveCount(0);
    await expect(opener(page)).toBeFocused();
    expect(sent).toHaveLength(0);
  });
}

test('only one request goes while it is in flight, and the dialog stays', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  const { sent } = await openBooking(page, async (route) => {
    await held;
    await route.fulfill({ json: { status: 'refunded', refundMinor: 100 } });
  });
  const dialog = await askToCancel(page);

  const confirm = dialog.getByRole('button', { name: 'Yes, cancel booking' });
  await expect(confirm).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Keep booking' })).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeDisabled();
  await dialog.getByLabel('Reason').press('Enter');
  await confirm.click({ force: true });
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  release();

  await expect(dialog).toHaveCount(0);
  expect(sent).toEqual([{ reason: 'Guest asked', refundMinor: refundableMinorOf(paidBooking) }]);
});

test('a booking closed in the meantime is read again, and says why', async ({ page }) => {
  let isClosed = false;
  await openBooking(page, (route) => {
    isClosed = true;
    return answer(409, 'ORDER_CLOSED')(route);
  });
  await page.route(`**${bookingPath}`, (route) =>
    route.fulfill({ json: isClosed ? { ...paidBooking, status: 'cancelled' } : paidBooking }),
  );

  await askToCancel(page);

  const notice = page.getByRole('status').filter({ hasText: 'changed while you were cancelling' });
  await expect(notice).toBeFocused();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(header(page)).toContainText('Cancelled');
  await expect(opener(page)).toHaveCount(0);
});
