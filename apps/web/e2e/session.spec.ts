import { expect, test, type Page } from '@playwright/test';
import { gotoLocale } from './helpers';
import { cartPayload } from './mock-cart';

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
  // /v1/me, then once more inside the refresh lock (another tab may have renewed it).
  expect(calls.me).toBe(2);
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

/**
 * A signed-in page whose access cookie expires when `expire()` is called: `/v1/me` and the given
 * route answer 401 until `/v1/auth/refresh` has been called.
 */
async function mockExpiry(
  page: Page,
  url: string,
  reply: object,
  { refreshStatus = 201, refused = 401 } = {},
) {
  const calls = { refresh: 0, write: 0 };
  let expired = false;
  let renewed = false;
  const dead = () => expired && !renewed;
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
  await page.addInitScript(() => localStorage.setItem('sa_session', '1'));
  await page.route('**/v1/me', (route) =>
    dead() ? route.fulfill({ status: 401, json: {} }) : route.fulfill({ json: profile }),
  );
  await page.route('**/v1/auth/refresh', (route) => {
    calls.refresh += 1;
    if (refreshStatus === 201) renewed = true;
    return route.fulfill({ status: refreshStatus, json: {} });
  });
  await page.route('**/v1/me/orders', (route) => route.fulfill({ json: [] }));
  await page.route('**/v1/me/wishlist', (route) => route.fulfill({ json: { slugs: [] } }));
  await page.route(url, (route) => {
    calls.write += 1;
    return dead()
      ? route.fulfill({ status: refused, json: {} })
      : route.fulfill({ status: 200, json: reply });
  });
  return { calls, expire: () => void (expired = true) };
}

const heartOf = (page: Page) =>
  page
    .locator('li', { has: page.locator('a[href$="/classic-evening-safari"]') })
    .locator('button[aria-pressed]')
    .first();

/**
 * The account page with one cancellable booking. The API treats sign-in as optional on cancel: with
 * no access cookie the caller is a stranger to the order and gets 403, not 401.
 */
async function openCancelDialog(page: Page, options: { refreshStatus?: number } = {}) {
  const soon = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
  const mock = await mockExpiry(page, '**/v1/orders/o1/cancel', {}, { ...options, refused: 403 });
  let cancelled = false;
  page.on('response', (response) => {
    if (response.url().endsWith('/cancel') && response.ok()) cancelled = true;
  });
  await page.route('**/v1/me/orders', (route) =>
    route.fulfill({
      json: [
        {
          id: 'o1',
          reference: 'SA-48217',
          email: profile.email,
          status: cancelled ? 'cancelled' : 'confirmed',
          paymentMode: 'online',
          items: [
            {
              id: 'i1',
              title: { en: 'Evening Safari', ar: 'سفاري المساء' },
              date: soon,
              slot: '14:30',
              pax: { adult: 2, child: 0, infant: 0 },
              lineTotalMinor: 25800,
              cancellation: { kind: 'free_until_hours', hours: 24 },
            },
          ],
          totals: { totalMinor: 25800 },
        },
      ],
    }),
  );
  await gotoLocale(page, '/account', 'en');
  await page.locator('article button', { hasText: 'Cancel' }).first().click();
  return { ...mock, dialog: page.getByRole('dialog') };
}

test('cancel with an expired access cookie renews it first and cancels', async ({ page }) => {
  const { calls, expire, dialog } = await openCancelDialog(page);
  expire();
  await dialog.getByRole('button', { name: 'Cancel booking' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('article')).toHaveCount(0);
  expect(calls).toEqual({ refresh: 1, write: 1 });
});

test('cancel after the session is over says it failed', async ({ page }) => {
  const { calls, expire, dialog } = await openCancelDialog(page, { refreshStatus: 401 });
  expire();
  await dialog.getByRole('button', { name: 'Cancel booking' }).click();
  await expect(dialog.getByRole('alert')).toBeVisible();
  expect(calls).toEqual({ refresh: 1, write: 1 });
});

test('a heart with an expired access cookie: one refresh, one retry, saved', async ({ page }) => {
  const { calls, expire } = await mockExpiry(page, '**/v1/me/wishlist', { slugs: [] });
  await gotoLocale(page, '/desert-safaris', 'en');
  await expect(heartOf(page)).toBeVisible();
  expire();
  await heartOf(page).click();
  await expect.poll(() => calls.write).toBe(2);
  expect(calls.refresh).toBe(1);
  await expect(heartOf(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(/could not save that change/)).toHaveCount(0);
});

test('a heart whose session cannot be renewed (server error) is rolled back with a notice', async ({
  page,
}) => {
  const { calls, expire } = await mockExpiry(
    page,
    '**/v1/me/wishlist',
    { slugs: [] },
    { refreshStatus: 500 },
  );
  await gotoLocale(page, '/desert-safaris', 'en');
  await expect(heartOf(page)).toBeVisible();
  expire();
  await heartOf(page).click();
  await expect(page.getByText(/could not save that change/)).toBeVisible();
  await expect(heartOf(page)).toHaveAttribute('aria-pressed', 'false');
  expect(calls).toEqual({ refresh: 1, write: 1 });
});

test('the cart is read only after the access cookie is renewed', async ({ page }) => {
  const order: string[] = [];
  let renewed = false;
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
  await page.addInitScript(() => localStorage.setItem('sa_session', '1'));
  await page.route('**/v1/me', (route) =>
    renewed ? route.fulfill({ json: profile }) : route.fulfill({ status: 401, json: {} }),
  );
  await page.route('**/v1/auth/refresh', (route) => {
    order.push('refresh');
    renewed = true;
    return route.fulfill({ status: 201, json: {} });
  });
  await page.route('**/v1/cart', (route) => {
    order.push('cart');
    return route.fulfill({ json: cartPayload(null) });
  });
  await gotoLocale(page, '/cart', 'en');
  await expect.poll(() => order.filter((step) => step === 'cart').length).toBeGreaterThan(0);
  expect(order[0]).toBe('refresh');
  expect(order.filter((step) => step === 'refresh')).toHaveLength(1);
});

for (const locks of ['web locks', 'storage lock'] as const) {
  test(`two tabs refreshing at once (${locks}) spend one refresh`, async ({ context }) => {
    const calls = { me: 0, refresh: 0 };
    let refreshed = false;
    // Hold both tabs' first /v1/me until each has asked, so both find the cookie expired.
    let release = () => {};
    const bothAsked = new Promise<void>((resolve) => (release = resolve));
    await context.addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
    await context.addInitScript((mode) => {
      localStorage.setItem('sa_session', '1');
      if (mode === 'storage lock') {
        Object.defineProperty(navigator, 'locks', { value: undefined });
      }
    }, locks);
    await context.route('**/v1/me', async (route) => {
      calls.me += 1;
      if (refreshed) return route.fulfill({ json: profile });
      const first = calls.me <= 2;
      if (calls.me === 2) release();
      if (first) await bothAsked;
      return route.fulfill({ status: 401, json: {} });
    });
    await context.route('**/v1/auth/refresh', async (route) => {
      calls.refresh += 1;
      // Slow enough that the other tab is waiting on the lock meanwhile.
      await new Promise((resolve) => setTimeout(resolve, 500));
      refreshed = true;
      await route.fulfill({ status: 201, json: profile });
    });

    const tabs = [await context.newPage(), await context.newPage()];
    await Promise.all(tabs.map((tab) => gotoLocale(tab, '/contact', 'en')));
    for (const tab of tabs) {
      const menu = await accountEntry(tab);
      await expect(menu.getByRole('link', { name: 'Account', exact: true })).toBeVisible();
    }
    expect(calls.refresh).toBe(1);
  });
}
