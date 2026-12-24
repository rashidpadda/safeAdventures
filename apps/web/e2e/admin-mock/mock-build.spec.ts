import { expect, test } from '@playwright/test';
import { gotoLocale } from '../helpers';
import { signInAsStaff } from './admin-session';

test('the mock build serves the admin from its own server, marked as sample data', async ({
  page,
  baseURL,
}) => {
  await signInAsStaff(page);
  await gotoLocale(page, '/admin');
  await expect(page).toHaveURL(/\/en\/admin\/bookings$/);
  expect(new URL(page.url()).origin).toBe(new URL(baseURL ?? '').origin);
  await expect(page.getByText('Sample data.')).toBeVisible();
});
