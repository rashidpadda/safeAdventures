/** B7 (D4): each legacy admin route is open only to the staff roles that may use it. */
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { can, STAFF_ROLES, type Permission, type StaffRole } from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { AuditLog, BlogPost, Category, Order, Product, SiteSetting, User, Asset } from '../schemas';
import { Client, TestApp, contact, nextWeekday, startApp } from './harness';

jest.setTimeout(120_000);

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

/** Every route of the two legacy admin controllers, with the permission it must ask for. */
const ROUTES: [Method, string, Permission][] = [
  ['GET', '/admin/summary', 'reports.read'],
  ['GET', '/admin/orders', 'bookings.read'],
  ['GET', '/admin/products', 'catalog.write'],
  // Cancels with a full refund, so it takes the right to refund (OQ4).
  ['POST', '/admin/orders/:order/cancel', 'refunds.issue'],
  ['POST', '/admin/orders/:order/notes', 'bookings.write'],
  ['GET', '/admin/audit', 'team.manage'],
  ['GET', '/admin/catalog/products', 'catalog.write'],
  ['GET', '/admin/catalog/products/:product', 'catalog.write'],
  ['PATCH', '/admin/catalog/products/:product', 'catalog.write'],
  ['POST', '/admin/catalog/products/:product/duplicate', 'catalog.write'],
  ['DELETE', '/admin/catalog/products/:product', 'catalog.write'],
  ['GET', '/admin/catalog/categories', 'catalog.write'],
  ['PATCH', '/admin/catalog/categories/:category', 'catalog.write'],
  ['GET', '/admin/site', 'settings.write'],
  ['PUT', '/admin/site', 'settings.write'],
  ['GET', '/admin/posts', 'content.write'],
  ['POST', '/admin/posts', 'content.write'],
  ['PATCH', '/admin/posts/:post', 'content.write'],
  ['DELETE', '/admin/posts/:post', 'content.write'],
  ['POST', '/admin/assets', 'catalog.write'],
];

let t: TestApp;
const ids: Record<string, string> = {};
const cookies = {} as Record<StaffRole, string>;

const model = <Doc>(name: string) => t.app.get<Model<Doc>>(getModelToken(name));

async function cookieFor(staffRole: StaffRole) {
  const user = await model<User>(User.name).create({
    email: `${staffRole}@example.test`,
    name: `Test ${staffRole}`,
    passwordHash: 'unused',
    role: 'admin',
    staffRole,
  });
  const token = t.app
    .get(JwtService)
    .sign(
      { sub: user.id, role: 'admin', email: user.email },
      { secret: process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret-change-me' },
    );
  return `sa_access=${token}`;
}

/** A browser holding that staff member's access cookie. */
function browserOf(staffRole: StaffRole) {
  const browser = new Client(t.base);
  browser.cookies.set('sa_access', cookies[staffRole].slice('sa_access='.length));
  return browser;
}

const call = (browser: Client, method: Method, path: string) =>
  browser.send(
    method,
    path.replace(/:(\w+)/, (_match, name: string) => ids[name]),
    method === 'GET' || method === 'DELETE' ? undefined : { text: 'spec', title: 'spec' },
  );

/** Everything these routes can change. */
async function snapshot() {
  const names = [
    Product.name,
    Category.name,
    BlogPost.name,
    SiteSetting.name,
    Order.name,
    Asset.name,
    AuditLog.name,
  ];
  const rows = await Promise.all(
    names.map((name) => model(name).find().select('-data').sort({ _id: 1 }).lean()),
  );
  return JSON.stringify(rows);
}

beforeAll(async () => {
  t = await startApp();
  for (const role of STAFF_ROLES) cookies[role] = await cookieFor(role);
  const anyId = async (name: string) => String((await model(name).findOne().lean())?._id);
  ids.product = await anyId(Product.name);
  ids.category = await anyId(Category.name);
  ids.post = await anyId(BlogPost.name);

  const guest = new Client(t.base);
  const tour = (await guest.get('/catalog/products/buggy-1000cc-two-seat')).body;
  await guest.post('/cart/items', {
    productId: tour.id,
    variantId: tour.variants[0].id,
    date: nextWeekday(4),
    slot: '08:00',
    pax: { adult: 2, child: 0, infant: 0 },
    addons: [],
  });
  const order = await guest.post('/checkout/start', contact('routes@example.test'));
  ids.order = order.body.orderId;
});

afterAll(async () => {
  await t?.close();
});

describe('legacy admin routes by staff role', () => {
  it.each(STAFF_ROLES)('refuses %s everything outside the role, changing nothing', async (role) => {
    const refused = ROUTES.filter(([, , permission]) => !can(role, permission));
    const before = await snapshot();

    for (const [method, path] of refused) {
      const reply = await call(browserOf(role), method, path);
      expect([method, path, reply.status]).toEqual([method, path, 403]);
    }

    expect(await snapshot()).toBe(before);
  });

  // Owner last: it may use every route, the destructive ones included.
  it.each([...STAFF_ROLES].reverse())('lets %s use every route of the role', async (role) => {
    for (const [method, path, permission] of ROUTES) {
      if (!can(role, permission) || method === 'DELETE') continue;
      const reply = await call(browserOf(role), method, path);
      expect([401, 403]).not.toContain(reply.status);
    }
  });

  it('refuses a switched-off admin on the next request', async () => {
    const browser = browserOf('admin');
    expect((await browser.get('/admin/orders')).status).toBe(200);

    await model<User>(User.name).updateOne({ email: 'admin@example.test' }, { isActive: false });

    expect((await browser.get('/admin/orders')).status).toBe(401);
  });
});
