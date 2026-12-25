import type { Page } from '@playwright/test';
import { staffProfile } from '../staff-profile';

/** Only the sign-in is answered: the screens under test get their data from the mock client. */
export async function signInAsStaff(page: Page, mockState?: string, staffRole?: string) {
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3101' }]);
  await page.route('**/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/v1/admin/me') return route.fulfill({ json: staffProfile(staffRole) });
    if (path !== '/v1/me') return route.fulfill({ status: 401, json: {} });
    return route.fulfill({
      json: {
        id: '64b000000000000000000001',
        name: 'Test Staff 01',
        email: 'staff01@example.test',
        role: 'admin',
        ...(staffRole ? { staffRole } : {}),
      },
    });
  });
  if (mockState) {
    await page.addInitScript((state) => localStorage.setItem('sa_mock_state', state), mockState);
  }
}
