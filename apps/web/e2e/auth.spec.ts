import { expect, test, type Page } from '@playwright/test';
import {
  assertHeadingOrder,
  assertNoOverflow,
  assertTapTargets,
  collectConsoleErrors,
  gotoLocale,
  type Locale,
} from './helpers';

const locales: Locale[] = ['en', 'ar'];
const routes = ['login', 'register', 'forgot', 'reset'] as const;

async function consent(page: Page) {
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
}

const isDesktop = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024;

for (const locale of locales) {
  test.describe(`auth ${locale}`, () => {
    for (const route of routes) {
      test(`${route}: layout, one h1, tap targets, no Google/Apple`, async ({ page }) => {
        const errors = collectConsoleErrors(page);
        await consent(page);
        await gotoLocale(page, `/${route}?token=abc`, locale);
        await expect(page.locator('main h1')).toHaveCount(1);
        await assertHeadingOrder(page);
        await assertNoOverflow(page, `${route} ${locale}`);
        await assertTapTargets(page, 'main');
        await expect(page.getByText(/google|apple|غوغل|آبل/i)).toHaveCount(0);
        // The dark panel is a desktop thing only.
        const panel = page.locator('main aside').first();
        if (isDesktop(page)) await expect(panel).toBeVisible();
        else await expect(panel).toBeHidden();
        expect(errors).toEqual([]);
      });
    }

    test('login: inputs are 48px with 16px text and the right autocomplete', async ({ page }) => {
      await consent(page);
      await gotoLocale(page, '/login', locale);
      const email = page.locator('input[name=email]');
      const password = page.locator('input[name=password]');
      await expect(email).toHaveAttribute('autocomplete', 'email');
      await expect(password).toHaveAttribute('autocomplete', 'current-password');
      await expect(email).toHaveAttribute('dir', 'ltr');
      for (const input of [email, password]) {
        const box = await input.boundingBox();
        expect(box!.height).toBeGreaterThanOrEqual(48);
        expect(await input.evaluate((el) => getComputedStyle(el).fontSize)).toBe('16px');
      }
      // No "keep me logged in": the API has no longer session.
      await expect(page.locator('input[type=checkbox]')).toHaveCount(0);
    });

    test('login: Show toggles the password field and is at least 44px', async ({ page }) => {
      await consent(page);
      await gotoLocale(page, '/login', locale);
      const password = page.locator('input[name=password]');
      const toggle = page.locator('button[aria-pressed]');
      await password.fill('secret123');
      await expect(password).toHaveAttribute('type', 'password');
      const box = await toggle.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
      await toggle.click();
      await expect(password).toHaveAttribute('type', 'text');
      await expect(password).toHaveValue('secret123');
    });

    test('login: wrong details show the generic block, never naming a field', async ({ page }) => {
      await page.route('**/v1/auth/login', (route) =>
        route.fulfill({ status: 401, json: { message: 'INVALID_LOGIN' } }),
      );
      await consent(page);
      await gotoLocale(page, '/login', locale);
      await page.locator('input[name=email]').fill('someone@example.com');
      await page.locator('input[name=password]').fill('wrong-pass1');
      await page.locator('main form button[type=submit]').click();
      const block = page.locator('main form [role=alert]');
      await expect(block).toBeVisible();
      await expect(block).not.toContainText(/password is|email is|كلمة المرور غير|البريد غير/i);
      await expect(page).toHaveURL(/\/login/);
    });

    test('login: a successful login goes to /account and double submit sends once', async ({
      page,
    }) => {
      let calls = 0;
      await page.route('**/v1/auth/login', async (route) => {
        calls += 1;
        await new Promise((r) => setTimeout(r, 300));
        await route.fulfill({ json: { id: 'u1', email: 'a@b.co', name: 'A B', role: 'customer' } });
      });
      await consent(page);
      await gotoLocale(page, '/login', locale);
      await page.locator('input[name=email]').fill('someone@example.com');
      await page.locator('input[name=password]').fill('right-pass1');
      const submit = page.locator('main form button[type=submit]');
      await submit.click();
      await submit.click({ force: true, timeout: 500 }).catch(() => undefined);
      await expect(page).toHaveURL(/\/account/);
      expect(calls).toBe(1);
    });

    test('register: first and last name are joined, strength bar follows the password', async ({
      page,
    }) => {
      let body: Record<string, string> | null = null;
      await page.route('**/v1/auth/register', (route) => {
        body = route.request().postDataJSON();
        return route.fulfill({ json: { id: 'u1' } });
      });
      await consent(page);
      await gotoLocale(page, '/register', locale);
      const password = page.locator('input[name=password]');
      await expect(password).toHaveAttribute('autocomplete', 'new-password');
      await password.fill('abc');
      await expect(page.locator('main [aria-live=polite]').first()).toBeVisible();
      await page.locator('input[name=first]').fill('Sophie');
      await page.locator('input[name=last]').fill('Martin');
      await page.locator('input[name=email]').fill('sophie@example.com');
      await password.fill('longenough123');
      await page.locator('main form button[type=submit]').click();
      await expect(page).toHaveURL(/\/account/);
      expect(body).toEqual({
        name: 'Sophie Martin',
        email: 'sophie@example.com',
        password: 'longenough123',
      });
      // No marketing checkbox: nothing stores that consent.
      await gotoLocale(page, '/register', locale);
      await expect(page.locator('input[type=checkbox]')).toHaveCount(0);
    });

    test('register: a weak password is stopped with a clear message, a used email says so', async ({
      page,
    }) => {
      await page.route('**/v1/auth/register', (route) =>
        route.fulfill({ status: 409, json: { message: 'EMAIL_IN_USE' } }),
      );
      await consent(page);
      await gotoLocale(page, '/register', locale);
      await page.locator('input[name=first]').fill('Sophie');
      await page.locator('input[name=last]').fill('Martin');
      await page.locator('input[name=email]').fill('sophie@example.com');
      await page.locator('input[name=password]').fill('short');
      await page.locator('main form button[type=submit]').click();
      await expect(page.locator('main form [role=alert]')).toHaveCount(1);
      await page.locator('input[name=password]').fill('longenough123');
      await page.locator('main form button[type=submit]').click();
      await expect(page.locator('main form [role=alert] a[href*="/login"]')).toBeVisible();
      await expect(page.locator('main form [role=alert] a[href*="/forgot"]')).toBeVisible();
    });

    test('forgot: always the generic success, resend is on a cooldown', async ({ page }) => {
      let calls = 0;
      await page.route('**/v1/auth/forgot', (route) => {
        calls += 1;
        return route.fulfill({ json: { ok: true } });
      });
      await consent(page);
      await gotoLocale(page, '/forgot', locale);
      await page.locator('input[name=email]').fill('nobody@example.com');
      await page.locator('main form button[type=submit]').click();
      await expect(page.getByRole('status')).toBeVisible();
      await expect(page.locator('input[name=email]')).toHaveValue('nobody@example.com');
      const again = page.locator('main form button[type=submit]');
      await expect(again).toBeDisabled();
      expect(calls).toBe(1);
    });

    test('reset: the checklist updates live and a bad link points to a new one', async ({
      page,
    }) => {
      await page.route('**/v1/auth/reset', (route) =>
        route.fulfill({ status: 400, json: { message: 'RESET_INVALID' } }),
      );
      await consent(page);
      await gotoLocale(page, '/reset?token=abc', locale);
      const submit = page.locator('main form button[type=submit]');
      await expect(submit).toBeDisabled();
      await page.locator('input[name=password]').fill('abcdefg1');
      await page.locator('input[name=repeat]').fill('abcdefg');
      await expect(submit).toBeDisabled();
      await page.locator('input[name=repeat]').fill('abcdefg1');
      await expect(submit).toBeEnabled();
      await submit.click();
      await expect(page.locator('main form [role=alert] a[href*="/forgot"]')).toBeVisible();
    });

    test('reset without a token says the link is missing', async ({ page }) => {
      await consent(page);
      await gotoLocale(page, '/reset', locale);
      await expect(page.locator('main form [role=alert] a[href*="/forgot"]')).toBeVisible();
    });
  });
}

// Needs the API (MONGO_MEMORY=true) and `E2E_API=1`: a new account can be created, logged out
// and logged in again; a wrong password gives the generic block.
test('@api register, then log in again with the same details', async ({ page, context }) => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  await consent(page);
  const email = `auth-${Date.now()}@example.com`;
  await gotoLocale(page, '/register', 'en');
  await page.locator('input[name=first]').fill('Sophie');
  await page.locator('input[name=last]').fill('Martin');
  await page.locator('input[name=email]').fill(email);
  await page.locator('input[name=password]').fill('longenough123');
  await page.locator('main form button[type=submit]').click();
  await expect(page).toHaveURL(/\/account/);
  await context.clearCookies();
  await consent(page);
  await gotoLocale(page, '/login', 'en');
  await page.locator('input[name=email]').fill(email);
  await page.locator('input[name=password]').fill('not-the-password1');
  await page.locator('main form button[type=submit]').click();
  await expect(page.locator('main form [role=alert]')).toBeVisible();
  await page.locator('input[name=password]').fill('longenough123');
  await page.locator('main form button[type=submit]').click();
  await expect(page).toHaveURL(/\/account/);
});

test.describe('wishlist at login', () => {
  const loginUi = async (page: Page) => {
    await gotoLocale(page, '/login', 'en');
    await page.locator('input[name=email]').fill('someone@example.com');
    await page.locator('input[name=password]').fill('right-pass1');
    await page.locator('main form button[type=submit]').click();
    await expect(page).toHaveURL(/\/account/);
  };
  const mockLogin = async (page: Page) =>
    page.route('**/v1/auth/login', (route) =>
      route.fulfill({ json: { id: 'u1', email: 'a@b.co', name: 'A B', role: 'customer' } }),
    );

  test('a heart saved just before logging in is added to the account before the list is replaced', async ({
    page,
  }) => {
    let pushed: string[] | null = null;
    let order: string[] = [];
    await consent(page);
    await mockLogin(page);
    await page.route('**/v1/me/wishlist', async (route) => {
      if (route.request().method() === 'POST') {
        order.push('post');
        pushed = route.request().postDataJSON().slugs;
        return route.fulfill({ json: { slugs: ['from-account', 'just-hearted'] } });
      }
      order.push('get');
      return route.fulfill({ json: { slugs: ['from-account', 'just-hearted'] } });
    });
    await page.route('**/v1/me', (route) => route.fulfill({ status: 401, json: {} }));
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('seeded')) {
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('sa_wishlist', JSON.stringify(['just-hearted']));
      }
    });
    await loginUi(page);
    expect(pushed).toEqual(['just-hearted']);
    // The add came first, then the account list replaced the device list (a union of both).
    expect(order.slice(0, 2)).toEqual(['post', 'get']);
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('sa_wishlist') ?? '[]'),
    );
    expect(saved).toEqual(['from-account', 'just-hearted']);
  });

  test('if adding to the account fails, the device list is kept as it is', async ({ page }) => {
    await consent(page);
    await mockLogin(page);
    let gets = 0;
    await page.route('**/v1/me/wishlist', (route) => {
      if (route.request().method() === 'POST') return route.fulfill({ status: 500, json: {} });
      gets += 1;
      return route.fulfill({ json: { slugs: [] } });
    });
    await page.route('**/v1/me', (route) => route.fulfill({ status: 401, json: {} }));
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('seeded')) {
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('sa_wishlist', JSON.stringify(['just-hearted']));
      }
    });
    await loginUi(page);
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('sa_wishlist') ?? '[]'),
    );
    expect(saved).toEqual(['just-hearted']);
    expect(gets).toBe(0);
  });
});

test.describe('?next= after login', () => {
  const login = async (page: Page, query: string) => {
    await consent(page);
    await page.route('**/v1/auth/login', (route) =>
      route.fulfill({ json: { id: 'u1', email: 'a@b.co', name: 'A B', role: 'customer' } }),
    );
    await page.goto(`/en/login${query}`);
    await page.locator('input[name=email]').fill('someone@example.com');
    await page.locator('input[name=password]').fill('right-pass1');
    await page.locator('main form button[type=submit]').click();
  };

  test('a same-site path is opened after logging in', async ({ page }) => {
    await login(page, '?next=/cart');
    await expect(page).toHaveURL(/\/en\/cart/);
  });

  for (const bad of ['//evil.example', 'https://evil.example/x', '/\\evil.example']) {
    test(`${bad} is ignored and the account page opens`, async ({ page }) => {
      await login(page, `?next=${encodeURIComponent(bad)}`);
      await expect(page).toHaveURL(/\/en\/account/);
      expect(new URL(page.url()).host).toBe(new URL('http://localhost:3100').host);
    });
  }
});
