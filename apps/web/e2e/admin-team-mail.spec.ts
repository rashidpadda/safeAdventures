import { expect, test } from '@playwright/test';
import { gotoLocale } from './helpers';
import { staffProfile } from './staff-profile';

/** The invitation is kept when its mail cannot be sent, and the inviter is told (B45d). */
const MEMBER = {
  id: '64b000000000000000000009',
  name: 'Test Staff 09',
  email: 'staff09@example.test',
  staffRole: 'finance',
  isActive: true,
  isInvitePending: true,
};
const ME = {
  id: '64b000000000000000000001',
  name: 'Test Staff 01',
  email: 'staff01@example.test',
  role: 'admin',
};

test('a mail that could not be sent is said, with what to do', async ({ page }) => {
  await page
    .context()
    .addCookies([{ name: 'sa_consent', value: '1', url: 'http://localhost:3100' }]);
  await page.route('**/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/v1/me') return route.fulfill({ json: ME });
    if (path === '/v1/admin/me') return route.fulfill({ json: staffProfile() });
    if (path === '/v1/admin/team/invite') {
      return route.fulfill({ status: 201, json: { ...MEMBER, isMailSent: false } });
    }
    return route.fulfill({ json: [] });
  });
  await gotoLocale(page, '/admin/team');

  await page.getByRole('button', { name: 'Invite someone' }).click();
  const dialog = page.getByRole('dialog', { name: 'Invite someone' });
  await dialog.getByRole('textbox', { name: 'Name' }).fill(MEMBER.name);
  await dialog.getByRole('textbox', { name: 'Email' }).fill(MEMBER.email);
  await dialog.getByRole('button', { name: 'Send invitation' }).click();

  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Forgot password');
});
