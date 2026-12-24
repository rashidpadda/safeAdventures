import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { assertNoOverflow, gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

/** Stage U sweep: every admin screen, in every state it can be forced into. */
const SCREENS = [
  // `empty` is what the screen says when there is nothing to list.
  { path: '/admin', empty: /No departures|Nothing/i },
  { path: '/admin/bookings', empty: /No bookings/i },
  { path: '/admin/calendar', empty: /No tours/i },
  { path: '/admin/products', empty: /No tours/i },
  { path: '/admin/promos', empty: /No codes/i },
  { path: '/admin/customers', empty: /No customers/i },
  { path: '/admin/partners', empty: /No applications/i },
  { path: '/admin/payments', empty: /No payments/i },
  { path: '/admin/team', empty: /No one on the team/i },
  // One record rather than a list, so these have no empty state.
  { path: '/admin/settings', empty: null },
  { path: `/admin/bookings/${'1'.padStart(24, '0')}`, empty: null },
  { path: `/admin/products/${(9000).toString(16).padStart(24, '0')}`, empty: null },
  { path: `/admin/customers/${'ccccccc1'.repeat(8)}`, empty: null },
] as const;

async function expectSound(page: Page, label: string) {
  await assertNoOverflow(page, label);
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map((violation) => `${violation.id}: ${violation.nodes[0]?.target}`),
    label,
  ).toEqual([]);
}

/** Forces the sample data into a state before the page is opened. */
async function openIn(page: Page, path: string, state: string) {
  await signInAsStaff(page, state);
  await gotoLocale(page, path);
}

for (const { path, empty } of SCREENS) {
  test.describe(path, () => {
    test('shows its content', async ({ page }) => {
      await openIn(page, path, 'normal');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByText('Loading…')).toHaveCount(0);
      await expectSound(page, `${path} normal`);
    });

    test('says it is loading', async ({ page }) => {
      await openIn(page, path, 'loading');
      await expect(page.getByText('Loading…').first()).toBeVisible();
      await expectSound(page, `${path} loading`);
    });

    test('says a read failed, and offers to try again', async ({ page }) => {
      await openIn(page, path, 'error');
      await expect(page.getByRole('button', { name: 'Try again' }).first()).toBeVisible();
      await expectSound(page, `${path} error`);
    });

    test('says when the role may not read it', async ({ page }) => {
      await openIn(page, path, 'forbidden');
      await expect(page.getByText('No access').first()).toBeVisible();
      await expectSound(page, `${path} forbidden`);
    });

    test('sends an ended session to sign in', async ({ page }) => {
      await signInAsStaff(page, 'signedOut');
      // The login page must find no session either, or it sends the person straight back.
      await page.route('**/v1/me', (route) =>
        page.url().includes('/login') ? route.fulfill({ status: 401, json: {} }) : route.fallback(),
      );
      await page.goto(`/en${path}`);
      await expect(page).toHaveURL(/\/en\/login\?next=/);
    });

    if (empty) {
      test('says there is nothing yet', async ({ page }) => {
        await openIn(page, path, 'empty');
        await expect(page.getByText(empty).first()).toBeVisible();
        await expectSound(page, `${path} empty`);
      });
    }
  });
}
