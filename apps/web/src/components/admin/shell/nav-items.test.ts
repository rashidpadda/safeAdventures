import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bottomBarItems, currentItem, isCurrentPath, visibleNavGroups } from './nav-items.ts';

const hrefs = (permissions: Parameters<typeof visibleNavGroups>[0]) =>
  visibleNavGroups(permissions).flatMap((group) => group.items.map((item) => item.href));

test('an owner sees every screen that exists', () => {
  assert.deepEqual(hrefs(['bookings.read', 'catalog.write', 'content.write', 'settings.write']), [
    '/admin',
    '/admin/bookings',
    '/admin/calendar',
    '/admin/products',
    '/admin/customers',
    '/admin/partners',
    '/admin/content/categories',
    '/admin/content/home',
    '/admin/content/website-text',
    '/admin/content/journal',
    '/admin/settings',
  ]);
});

test('a role only sees its own screens, and empty groups disappear', () => {
  const groups = visibleNavGroups(['bookings.read']);
  assert.deepEqual(
    groups.map((group) => group.id),
    ['operations', 'people'],
  );
  assert.deepEqual(visibleNavGroups([]), []);
});

test('a screen stays selected on its sub-pages only', () => {
  assert.equal(isCurrentPath('/admin/products', '/admin/products'), true);
  assert.equal(isCurrentPath('/admin/products/abc', '/admin/products'), true);
  assert.equal(isCurrentPath('/admin/products-old', '/admin/products'), false);
});

/** Every module without data, except the ones named. */
const only =
  (...modules: string[]) =>
  (module: string) =>
    modules.includes(module) ? ('mock' as const) : ('unavailable' as const);
const paths = (permissions: Parameters<typeof visibleNavGroups>[0], ...modules: string[]) =>
  visibleNavGroups(permissions, only(...modules)).flatMap((group) =>
    group.items.map((item) => item.href),
  );

test('a new screen is listed only once it has data; otherwise the menu is as before', () => {
  assert.deepEqual(paths(['bookings.read'], 'dashboard'), ['/admin', '/admin/bookings']);
  assert.deepEqual(paths(['bookings.read']), ['/admin/bookings']);
  for (const [module, permission, href] of [
    ['calendar', 'catalog.write', '/admin/calendar'],
    ['promos', 'pricing.write', '/admin/promos'],
    ['payments', 'reports.read', '/admin/payments'],
    ['customers', 'bookings.read', '/admin/customers'],
    ['partners', 'bookings.read', '/admin/partners'],
    ['team', 'team.manage', '/admin/team'],
  ] as const) {
    assert.ok(paths([permission], module).includes(href), href);
    assert.ok(!paths([permission]).includes(href), href);
  }
});

test('/admin is current only on itself, not on every admin screen', () => {
  assert.equal(isCurrentPath('/admin', '/admin'), true);
  assert.equal(isCurrentPath('/admin/bookings', '/admin'), false);
});

test('the phone bar follows the sidebar: no entry without a permission or a screen', () => {
  const ids = (...args: Parameters<typeof bottomBarItems>) =>
    bottomBarItems(...args).map((item) => item.id);
  assert.deepEqual(ids(['bookings.read'], only('dashboard')), ['dashboard', 'bookings']);
  assert.deepEqual(ids(['bookings.read'], only()), ['bookings']);
  assert.deepEqual(ids(['content.write'], only('dashboard')), []);
});

test('the current screen is the menu entry the address falls under', () => {
  const at = (path: string) => currentItem(['bookings.read'], path, only('dashboard'))?.id;
  assert.equal(at('/admin'), 'dashboard');
  assert.equal(at('/admin/bookings'), 'bookings');
  assert.equal(at('/admin/nowhere'), undefined);
});
