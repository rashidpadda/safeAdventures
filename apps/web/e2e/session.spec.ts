import { expect, test, type Page } from '@playwright/test';
import { gotoLocale } from './helpers';

/** Header, drawer and /login follow the session. The API is mocked. */
const profile = {
  id: 'u1',
  email: 'sophie@example.com',
  name: 'Sophie Martin',
  phone: '',
  savedTravellers: [],
  wishlist: [],
};

type Session = 'signed-in' | 'expired-access' | 'guest';

/**
 * `expired-access`: /v1/me answers 401 until /v1/auth/refresh is called (the 15-minute access
 * cookie has gone, the refresh cookie is still good). Returns the request counters.
 */
async function mockSession(page: Page, session: Session, { hint = session !== 'guest' } = {}) {
  const calls = { me: 0, refresh: 0 };
  let refreshed = false;
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
  if (hint) await page.addInitScript(() => localStorage.setItem('sa_session', '1'));
  await page.route('**/v1/me', (route) => {
    calls.me += 1;
    const ok = session === 'signed-in' || (session === 'expired-access' && refreshed);
    return ok ? route.fulfill({ json: profile }) : route.fulfill({ status: 401, json: {} });
  });
  await page.route('**/v1/auth/refresh', (route) => {
    calls.refresh += 1;
    if (session !== 'expired-access') return route.fulfill({ status: 401, json: {} });
    refreshed = true;
    return route.fulfill({ status: 201, json: profile });
  });
  await page.route('**/v1/me/orders', (route) => route.fulfill({ json: [] }));
  await page.route('**/v1/me/wishlist', (route) => route.fulfill({ json: { slugs: [] } }));
  return calls;
}

/** The account entry of the current layout: in the header from 1280px, else in the drawer. */
async function accountEntry(page: Page) {
  if ((page.viewportSize()?.width ?? 0) >= 1280) return page.locator('header');
  await page.getByRole('button', { name: /open menu|فتح القائمة/i }).click();
  return page.getByRole('dialog');
}

for (const locale of ['en', 'ar'] as const) {
  const account = locale === 'en' ? 'Account' : 'الحساب';
  const signIn = locale === 'en' ? 'Sign in' : 'تسجيل الدخول';

  test.describe(`session ${locale}`, () => {
    for (const session of ['signed-in', 'expired-access'] as const) {
      test(`${session}: the header or drawer shows Account`, async ({ page }) => {
        await mockSession(page, session);
        await gotoLocale(page, '/contact', locale);
        const menu = await accountEntry(page);
        await expect(menu.getByRole('link', { name: account, exact: true })).toBeVisible();
        await expect(menu.locator('a[href$="/login"]')).toHaveCount(0);
      });
    }

    test('guest: Sign in, and no session request is made', async ({ page }) => {
      const calls = await mockSession(page, 'guest');
      await gotoLocale(page, '/contact', locale);
      const menu = await accountEntry(page);
      await expect(menu.getByRole('link', { name: signIn, exact: true })).toBeVisible();
      expect(calls).toEqual({ me: 0, refresh: 0 });
    });
  });
}

test('a stale session mark is dropped after one refused check', async ({ page }) => {
  const calls = await mockSession(page, 'guest', { hint: true });
  await gotoLocale(page, '/contact', 'en');
  await expect.poll(() => calls.refresh).toBe(1);
  expect(calls.me).toBe(1);
  expect(await page.evaluate(() => localStorage.getItem('sa_session'))).toBeNull();
});

test('signed in, /login goes to the account page', async ({ page }) => {
  await mockSession(page, 'signed-in');
  await page.goto('/en/login');
  await expect(page).toHaveURL(/\/en\/account$/);
});

test('signed in without the mark, /login still finds the session', async ({ page }) => {
  await mockSession(page, 'signed-in', { hint: false });
  await page.goto('/en/login');
  await expect(page).toHaveURL(/\/en\/account$/);
});

test('signed in, an outside next= is ignored', async ({ page }) => {
  await mockSession(page, 'signed-in');
  await page.goto('/en/login?next=//evil.example');
  await expect(page).toHaveURL(/localhost:3100\/en\/account$/);
});

test('signed in, a same-site next= is followed', async ({ page }) => {
  await mockSession(page, 'signed-in');
  await page.goto('/en/login?next=/cart');
  await expect(page).toHaveURL(/\/en\/cart$/);
});

test('a guest stays on /login', async ({ page }) => {
  const calls = await mockSession(page, 'guest');
  await page.goto('/en/login');
  await expect.poll(() => calls.refresh).toBe(1);
  await expect(page).toHaveURL(/\/en\/login$/);
  await expect(page.locator('input[name=email]')).toBeVisible();
});
