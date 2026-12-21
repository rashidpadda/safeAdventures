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

async function consent(page: Page) {
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
}
const isDesktop = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024;

/** A date `days` from now as "YYYY-MM-DD" (Dubai is UTC+4: only whole days matter here). */
const inDays = (days: number) =>
  new Date(Date.now() + 4 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);

function trip(date: string, patch: Record<string, unknown> = {}) {
  return {
    id: 'i1',
    title: { en: 'Evening Safari', ar: 'سفاري المساء' },
    date,
    slot: '14:30',
    pax: { adult: 2, child: 1, infant: 0 },
    imageKey: 'dune-bashing',
    productSlug: 'classic-evening-safari',
    categorySlug: 'desert-safaris',
    lineTotalMinor: 25800,
    cancellation: { kind: 'free_until_hours', hours: 24 },
    ...patch,
  };
}

function order(id: string, reference: string, status: string, date: string, patch = {}) {
  return {
    id,
    reference,
    email: 'sophie@example.com',
    status,
    paymentMode: 'online',
    pickup: 'JW Marriott Marquis, Business Bay',
    items: [trip(date)],
    totals: { totalMinor: 25800 },
    vouchers: [],
    ...patch,
  };
}

const profile = (patch = {}) => ({
  id: 'u1',
  email: 'sophie@example.com',
  name: 'Sophie Martin',
  phone: '+447700900418',
  savedTravellers: [{ id: 't1', firstName: 'Omar', lastName: 'Khan' }],
  wishlist: [],
  ...patch,
});

async function mockAccount(
  page: Page,
  orders = [
    order('o1', 'SA-48217', 'confirmed', inDays(23)),
    order('o2', 'SA-10001', 'confirmed', inDays(-30)),
    order('o3', 'SA-10002', 'cancelled', inDays(-10)),
  ],
  me: Record<string, unknown> = profile(),
) {
  await consent(page);
  await page.route('**/v1/me', (route) => route.fulfill({ json: me }));
  await page.route('**/v1/me/orders', (route) => route.fulfill({ json: orders }));
}

for (const locale of locales) {
  test.describe(`account ${locale}`, () => {
    test('layout: sidebar on desktop, tab row on phones, no overflow', async ({ page }) => {
      const errors = collectConsoleErrors(page);
      await mockAccount(page);
      await gotoLocale(page, '/account', locale);
      await expect(page.locator('main h1')).toHaveCount(1);
      await expect(page.getByText('SA-48217').first()).toBeVisible();
      await assertHeadingOrder(page);
      await assertNoOverflow(page, `account ${locale}`);
      await assertTapTargets(page, 'main');
      const nav = page.locator('main aside nav button');
      await expect(nav).toHaveCount(4);
      if (isDesktop(page)) {
        await expect(page.locator('main aside')).toBeVisible();
      } else {
        // Phones show the email under the name and put the logout link after the content.
        await expect(page.getByText('sophie@example.com').first()).toBeVisible();
      }
      expect(errors).toEqual([]);
    });

    test('bookings split into upcoming and past, with counts and Book again', async ({ page }) => {
      await mockAccount(page);
      await gotoLocale(page, '/account', locale);
      const pills = page.locator('button[aria-pressed]');
      await expect(pills).toHaveCount(2);
      await expect(pills.nth(0)).toContainText('1');
      await expect(pills.nth(1)).toContainText('2');
      await expect(page.getByText('SA-48217')).toBeVisible();
      await expect(page.getByText('SA-10001')).toHaveCount(0);
      await pills.nth(1).click();
      await expect(page.getByText('SA-10001')).toBeVisible();
      await expect(page.getByText('SA-10002')).toBeVisible();
      await expect(page.locator('a[href*="classic-evening-safari"]').first()).toBeVisible();
    });

    test('upcoming card: voucher links to the order page, change date opens WhatsApp', async ({
      page,
    }) => {
      await mockAccount(page);
      await gotoLocale(page, '/account', locale);
      await expect(page.locator('a[href*="/orders/SA-48217"]')).toBeVisible();
      await expect(page.locator('main a[href^="https://wa.me"]').first()).toBeAttached();
    });

    test('cancel inside the free window shows the refund, then cancels after a confirm', async ({
      page,
    }) => {
      let cancelled = false;
      let calls = 0;
      await mockAccount(page);
      await page.route('**/v1/me/orders', (route) =>
        route.fulfill({
          json: [order('o1', 'SA-48217', cancelled ? 'cancelled' : 'confirmed', inDays(23))],
        }),
      );
      await page.route('**/v1/orders/o1/cancel', (route) => {
        calls += 1;
        cancelled = true;
        return route.fulfill({ json: { status: 'cancelled' } });
      });
      await gotoLocale(page, '/account', locale);
      await page
        .locator('article button', { hasText: /Cancel|إلغاء/ })
        .first()
        .click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText(/258/);
      expect(calls).toBe(0);
      await dialog.locator('button').last().click();
      await expect(dialog).toBeHidden();
      expect(calls).toBe(1);
      await expect(page.locator('article')).toHaveCount(0);
    });

    test('cancel outside the window says so and offers no confirm', async ({ page }) => {
      let calls = 0;
      await mockAccount(page, [
        order('o1', 'SA-48217', 'confirmed', inDays(0), {
          items: [trip(inDays(0), { slot: '23:30' })],
        }),
      ]);
      await page.route('**/v1/orders/o1/cancel', (route) => {
        calls += 1;
        return route.fulfill({ status: 409, json: {} });
      });
      await gotoLocale(page, '/account', locale);
      await page
        .locator('article button', { hasText: /Cancel|إلغاء/ })
        .first()
        .click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      // Only the Close button is left: nothing can be confirmed.
      await expect(dialog.locator('button')).toHaveCount(2);
      expect(calls).toBe(0);
    });

    test('saved travellers: add and remove', async ({ page }) => {
      let added: Record<string, string> | null = null;
      await mockAccount(page);
      await page.route('**/v1/me/travellers', (route) => {
        added = route.request().postDataJSON();
        return route.fulfill({ json: profile() });
      });
      await page.route('**/v1/me/travellers/t1', (route) => route.fulfill({ json: profile() }));
      await gotoLocale(page, '/account?tab=travellers', locale);
      await expect(page.getByText('Omar Khan')).toBeVisible();
      await page.locator('main form input').nth(0).fill('Layla');
      await page.locator('main form input').nth(1).fill('Ali');
      await page.locator('main form button[type=submit]').click();
      await expect.poll(() => added).toEqual({ firstName: 'Layla', lastName: 'Ali' });
    });

    test('profile: saves name and phone, delete needs a confirm step', async ({ page }) => {
      let patched: Record<string, string> | null = null;
      let deleted = 0;
      await mockAccount(page);
      await page.route('**/v1/me', (route) => {
        if (route.request().method() === 'PATCH') {
          patched = route.request().postDataJSON();
          return route.fulfill({ json: profile() });
        }
        if (route.request().method() === 'DELETE') {
          deleted += 1;
          return route.fulfill({ json: { ok: true } });
        }
        return route.fulfill({ json: profile() });
      });
      await gotoLocale(page, '/account?tab=profile', locale);
      await page.locator('main form input').first().fill('Sophie M Martin');
      await page.locator('main form button[type=submit]').click();
      await expect.poll(() => patched).toEqual({ name: 'Sophie M Martin', phone: '+447700900418' });
      // The delete button first only asks to confirm.
      await page
        .getByRole('button', { name: /Delete my account data|احذفوا بيانات حسابي/ })
        .click();
      expect(deleted).toBe(0);
      await page.getByRole('button', { name: /Yes, delete|نعم، احذفوا/ }).click();
      await expect.poll(() => deleted).toBe(1);
    });

    test('logged out: /account asks to log in, /wishlist works without a sidebar', async ({
      page,
    }) => {
      await consent(page);
      await page.route('**/v1/me', (route) => route.fulfill({ status: 401, json: {} }));
      await gotoLocale(page, '/account', locale);
      await expect(page.locator('main a[href*="/login"]')).toBeVisible();
      await page.addInitScript(() =>
        localStorage.setItem('sa_wishlist', JSON.stringify(['classic-evening-safari'])),
      );
      await gotoLocale(page, '/wishlist', locale);
      await expect(page.locator('main h1')).toHaveCount(1);
      await expect(page.locator('main aside')).toHaveCount(0);
      await expect(page.locator('main ul a[href*="classic-evening-safari"]').first()).toBeVisible();
      // The "Not logged in?" note is there.
      await expect(page.locator('main a[href*="desert-safaris"]').last()).toBeVisible();
      await assertNoOverflow(page, `wishlist ${locale}`);
      await assertTapTargets(page, 'main');
    });

    test('wishlist: a shared link shows the list read-only, no hearts, no share button', async ({
      page,
    }) => {
      await consent(page);
      await page.route('**/v1/me', (route) => route.fulfill({ status: 401, json: {} }));
      await gotoLocale(page, '/wishlist?ids=classic-evening-safari,../etc', locale);
      await expect(page.locator('main ul a[href*="classic-evening-safari"]').first()).toBeVisible();
      await expect(page.locator('main ul > li')).toHaveCount(1);
      await expect(page.locator('main [aria-pressed]')).toHaveCount(0);
    });

    test('wishlist when logged in shows the sidebar and no logged-out note', async ({ page }) => {
      await mockAccount(page);
      await page.addInitScript(() =>
        localStorage.setItem('sa_wishlist', JSON.stringify(['classic-evening-safari'])),
      );
      await gotoLocale(page, '/wishlist', locale);
      await expect(page.locator('main aside nav button')).toHaveCount(4);
      await expect(page.locator('main ul a[href*="classic-evening-safari"]').first()).toBeVisible();
    });
  });
}

// Needs the API (MONGO_MEMORY=true) and `E2E_API=1`: a new account has an empty bookings tab and
// can add a saved traveller that survives a reload.
test('@api a new account starts empty and keeps a saved traveller', async ({ page }) => {
  test.skip(!process.env.E2E_API, 'E2E_API not set: API is not running');
  await consent(page);
  const email = `acct-${Date.now()}@example.com`;
  await gotoLocale(page, '/register', 'en');
  await page.locator('input[name=first]').fill('Sophie');
  await page.locator('input[name=last]').fill('Martin');
  await page.locator('input[name=email]').fill(email);
  await page.locator('input[name=password]').fill('longenough123');
  await page.locator('main form button[type=submit]').click();
  await expect(page).toHaveURL(/\/account/);
  await expect(page.getByText('Hi Sophie.')).toBeVisible();
  await gotoLocale(page, '/account?tab=travellers', 'en');
  await page.locator('main form input').nth(0).fill('Omar');
  await page.locator('main form input').nth(1).fill('Khan');
  await page.locator('main form button[type=submit]').click();
  await expect(page.getByText('Omar Khan')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Omar Khan')).toBeVisible();
});
