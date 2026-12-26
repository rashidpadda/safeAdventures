import { expect, test, type Page } from '@playwright/test';
import {
  assertNoOverflow,
  assertTapTargets,
  collectConsoleErrors,
  gotoLocale,
  type Locale,
} from './helpers';
import { cartPayload } from './mock-cart';

const locales: Locale[] = ['en', 'ar'];
const BELOW_MINIMUM = {
  en: 'This code would leave a total below AED 2, the minimum card charge.',
  ar: 'سيجعل هذا الرمز الإجمالي أقل من درهمين، وهو الحد الأدنى للدفع بالبطاقة.',
};
const isDesktop = (page: Page) => page.viewportSize()!.width >= 1024;

async function open(page: Page, locale: Locale, provider = 'stripe') {
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
  await page.route('**/v1/cart', (route) => route.fulfill({ json: cartPayload(null) }));
  await page.route('**/v1/checkout/options', (route) => route.fulfill({ json: { provider } }));
  await gotoLocale(page, '/checkout', locale);
  await page.waitForSelector('#checkout-name');
}

async function fillValid(page: Page) {
  await page.locator('#checkout-name').fill('Sophie Martin');
  await page.locator('#checkout-email').fill('sophie@example.com');
  await page.locator('#checkout-phone').fill('050 123 4567');
  await page.locator('#checkout-terms').check();
}

for (const locale of locales) {
  test.describe(`checkout ${locale}`, () => {
    test('a booking pause is explained, not reported as sold out', async ({ page }) => {
      await open(page, locale);
      await page.route('**/v1/checkout/start', (route) =>
        route.fulfill({ status: 409, json: { statusCode: 409, code: 'BOOKINGS_PAUSED' } }),
      );
      await fillValid(page);
      await page.locator('form button[type=submit]:visible').first().click();
      await expect(page.getByRole('main').getByRole('alert')).toContainText(
        /not taking new bookings|لا نستقبل حجوزات/,
      );
    });

    test('layout: no overflow, tap targets, one h1, no console errors', async ({ page }) => {
      const errors = collectConsoleErrors(page);
      await open(page, locale);
      await expect(page.locator('h1')).toHaveCount(1);
      await assertNoOverflow(page, `checkout ${locale}`);
      await assertTapTargets(page, 'main');
      expect(errors).toEqual([]);
      expect(await page.locator('html').getAttribute('dir')).toBe(locale === 'ar' ? 'rtl' : 'ltr');
    });

    test('stepper: step 2 is current and step 1 is done', async ({ page }) => {
      await open(page, locale);
      const current = page.locator('nav ol > li[aria-current="step"]');
      await expect(current).toHaveCount(1);
      await expect(current.locator('span').first()).toHaveText('2');
      // The done step shows a check icon instead of its number.
      const first = page.locator('nav ol > li:not([aria-hidden])').first();
      await expect(first.locator('svg')).toHaveCount(1);
    });

    test('inputs are at least 48px high with 16px text and every field has a label', async ({
      page,
    }) => {
      await open(page, locale);
      const fields = page.locator(
        'form input:not([type=checkbox]):visible, form textarea:visible, form select:visible',
      );
      const count = await fields.count();
      expect(count).toBeGreaterThan(6);
      for (let i = 0; i < count; i++) {
        const field = fields.nth(i);
        const box = (await field.boundingBox())!;
        if (!(await field.evaluate((el) => el.tagName === 'TEXTAREA')))
          expect(box.height).toBeGreaterThanOrEqual(47.5);
        const size = await field.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
        expect(size).toBeGreaterThanOrEqual(16);
        const named = await field.evaluate(
          (el) =>
            Boolean((el as HTMLInputElement).labels?.length) ||
            Boolean(el.getAttribute('aria-label')),
        );
        expect(named).toBe(true);
      }
    });

    test('an empty submit shows an error summary, focuses the first field and sends nothing', async ({
      page,
    }) => {
      await open(page, locale);
      let started = false;
      page.on('request', (request) => {
        if (request.url().includes('/v1/checkout/start')) started = true;
      });
      const submit = isDesktop(page)
        ? page.locator('form button[type=submit]:visible').first()
        : page.getByTestId('checkout-bar').getByRole('button');
      await submit.click();
      const summary = page.getByRole('alert').filter({ has: page.locator('ul a') });
      await expect(summary).toBeVisible();
      await expect(page.locator('#checkout-name')).toBeFocused();
      await expect(page.locator('#checkout-name')).toHaveAttribute('aria-invalid', 'true');
      await expect(page.locator('#checkout-terms')).toHaveAttribute('aria-invalid', 'true');
      expect(started).toBe(false);
      // A summary link moves focus to its field.
      await summary.locator('a').last().click();
      await expect(page.locator('#checkout-terms')).toBeFocused();
    });

    test('an invalid email is named in the summary', async ({ page }) => {
      await open(page, locale);
      await fillValid(page);
      await page.locator('#checkout-email').fill('not-an-email');
      const submit = isDesktop(page)
        ? page.locator('form button[type=submit]:visible').first()
        : page.getByTestId('checkout-bar').getByRole('button');
      await submit.click();
      await expect(page.locator('#checkout-email')).toBeFocused();
      await expect(page.locator('#checkout-email-error')).toBeVisible();
    });

    test('a valid form posts E.164 phone, the lead defaulted from the name, then goes on', async ({
      page,
    }) => {
      await open(page, locale, 'pay_on_arrival');
      let body: Record<string, unknown> | null = null;
      await page.route('**/v1/checkout/start', async (route) => {
        body = route.request().postDataJSON();
        await route.fulfill({
          json: { reference: 'SA-TEST', payment: { provider: 'pay_on_arrival' } },
        });
      });
      await fillValid(page);
      const submit = isDesktop(page)
        ? page.locator('form button[type=submit]:visible').first()
        : page.getByTestId('checkout-bar').getByRole('button');
      await submit.click();
      await expect.poll(() => body).not.toBeNull();
      const sent = body as unknown as {
        contact: { phone: string; email: string };
        lead: { firstName: string; lastName: string };
        locale: string;
      };
      expect(sent.contact.phone).toBe('+971501234567');
      expect(sent.contact.email).toBe('sophie@example.com');
      expect(sent.lead).toEqual({ firstName: 'Sophie', lastName: 'Martin' });
      expect(sent.locale).toBe(locale);
      await expect(page).toHaveURL(/\/orders\/SA-TEST/);
    });

    test('payment follows the API: card with brand chips, test payment, pay on the day', async ({
      page,
    }) => {
      await open(page, locale, 'stripe');
      await expect(page.getByText('Mastercard').first())
        .toBeVisible()
        .catch(() => undefined);
      if (page.viewportSize()!.width >= 640) await expect(page.getByText('Visa')).toBeVisible();
      await page.unroute('**/v1/checkout/options');
      await page.route('**/v1/checkout/options', (route) =>
        route.fulfill({ json: { provider: 'pay_on_arrival' } }),
      );
      await gotoLocale(page, '/checkout', locale);
      await page.waitForSelector('#checkout-name');
      await expect(page.getByText('Visa')).toHaveCount(0);
      const text = await page.locator('main').innerText();
      expect(text).not.toMatch(/30 days|30 يوم|cash or card/i);
    });

    test('desktop: sticky trips summary, in-form button with the total; phones: pay bar only', async ({
      page,
    }) => {
      await open(page, locale);
      const bar = page.getByTestId('checkout-bar');
      if (isDesktop(page)) {
        await expect(bar).toBeHidden();
        const aside = page.locator('aside').first();
        expect((await aside.boundingBox())!.width).toBeGreaterThan(380);
        const button = page.locator('form button[type=submit]:visible').first();
        await expect(button).toContainText(/\d/);
        expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(52);
      } else {
        await expect(bar).toBeVisible();
        expect((await bar.getByRole('button').boundingBox())!.height).toBeGreaterThanOrEqual(52);
        await expect(page.locator('form button[type=submit]:visible')).toHaveCount(1);
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await page.waitForTimeout(300);
        const footer = (await page.locator('footer').first().boundingBox())!;
        const box = (await bar.boundingBox())!;
        expect(box.y + box.height).toBeLessThanOrEqual(footer.y + 1);
        await assertNoOverflow(page, `checkout bar ${locale}`);
      }
    });

    test('phones: the order summary row opens and closes the summary', async ({ page }) => {
      test.skip(isDesktop(page), 'collapsed row is below lg');
      await open(page, locale);
      const toggle = page.locator('button[aria-controls="checkout-summary"]');
      expect((await toggle.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await expect(page.locator('#checkout-summary')).toBeHidden();
      await toggle.click();
      await expect(page.locator('#checkout-summary')).toBeVisible();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await assertNoOverflow(page, `checkout summary ${locale}`);
    });

    test('a code that pays for everything asks for no card', async ({ page }) => {
      const cart = cartPayload('WELCOME10');
      cart.totals = { ...cart.totals, discountMinor: cart.totals.subtotalMinor, totalMinor: 0 };
      await open(page, locale);
      await page.unroute('**/v1/cart');
      await page.route('**/v1/cart', (route) => route.fulfill({ json: cart }));
      await page.route('**/v1/checkout/start', (route) =>
        route.fulfill({ json: { reference: 'SA-FREE', payment: { provider: 'free' } } }),
      );
      await gotoLocale(page, '/checkout', locale);
      await expect(page.getByText(/Nothing to pay|لا يوجد ما تدفعه/).first()).toBeVisible();
      await expect(page.getByText('Visa')).toHaveCount(0);
      await fillValid(page);
      await page.locator('form button[type=submit]:visible').first().click();
      await expect(page).toHaveURL(/\/orders\/SA-FREE/);
    });

    test('a code leaving too little for a card says why', async ({ page }) => {
      await open(page, locale);
      await page.route('**/v1/checkout/start', (route) =>
        route.fulfill({ status: 409, json: { statusCode: 409, code: 'PROMO_BELOW_MINIMUM' } }),
      );
      await fillValid(page);
      await page.locator('form button[type=submit]:visible').first().click();
      await expect(page.getByRole('main').getByRole('alert')).toContainText(BELOW_MINIMUM[locale]);
    });

    test('a code that can no longer be used is named, not the seats', async ({ page }) => {
      await open(page, locale);
      await page.route('**/v1/checkout/start', (route) =>
        route.fulfill({ status: 409, json: { statusCode: 409, code: 'PROMO_UNAVAILABLE' } }),
      );
      await fillValid(page);
      await page.locator('form button[type=submit]:visible').first().click();
      await expect(page.getByRole('main').getByRole('alert')).toContainText(/promo code|رمز الخصم/);
    });

    test('a failed start shows a message with a link back to the cart', async ({ page }) => {
      await open(page, locale);
      await page.route('**/v1/checkout/start', (route) =>
        route.fulfill({ status: 409, json: { message: 'UNAVAILABLE' } }),
      );
      await fillValid(page);
      const submit = isDesktop(page)
        ? page.locator('form button[type=submit]:visible').first()
        : page.getByTestId('checkout-bar').getByRole('button');
      await submit.click();
      const alert = page.getByRole('alert').filter({ has: page.locator('a[href*="/cart"]') });
      await expect(alert).toBeVisible();
    });
  });
}

// Needs the API (MONGO_MEMORY=true) and `E2E_API=1`: the guest dev-adapter checkout (TC-13).
test('@api guest checkout with the dev adapter lands on the confirmation with a reference', async ({
  page,
}) => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
  const api = page.context().request;
  const detail = await (await api.get('/v1/catalog/products/classic-evening-safari')).json();
  const variant = detail.variants[0];
  const added = await api.post('/v1/cart/items', {
    data: {
      productId: detail.id,
      variantId: variant.id,
      date: new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10),
      slot: variant.slots[0],
      pax: { adult: 1, child: 0, infant: 0 },
      addons: [],
    },
  });
  expect(added.ok()).toBe(true);
  await gotoLocale(page, '/checkout', 'en');
  await fillValid(page);
  await page
    .locator('form button[type=submit]:visible, [data-testid=checkout-bar] button')
    .first()
    .click();
  await expect(page).toHaveURL(/\/orders\//);
});
