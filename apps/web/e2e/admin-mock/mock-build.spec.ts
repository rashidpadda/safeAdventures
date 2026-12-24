import { expect, test } from '@playwright/test';
import { gotoLocale } from '../helpers';

test('the mock build serves the admin route on its own server', async ({ page, baseURL }) => {
  const response = await gotoLocale(page, '/admin');
  expect(response?.status()).toBe(200);
  expect(new URL(page.url()).origin).toBe(new URL(baseURL ?? '').origin);
});
