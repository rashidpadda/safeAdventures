/** B45a: the business settings are never replaced by accident. */
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import {
  can,
  defaultBusinessSettings,
  siteDocumentSchema,
  STAFF_ROLES,
  type SiteDocument,
  type BusinessSettings,
  type StaffRole,
} from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { AuditLog, SiteSetting, User } from '../schemas';
import { ADMIN, Client, TestApp, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let admin: Client;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));
const settings = () => model<SiteSetting>(SiteSetting.name);

beforeAll(async () => {
  t = await startApp({}, [
    async () => (await import('../admin/settings/settings.module')).SettingsModule,
  ]);
  admin = new Client(t.base);
  await admin.post('/auth/login', ADMIN);
});

afterAll(async () => {
  await t?.close();
});

beforeEach(async () => {
  await settings().deleteMany({ key: 'site' });
});

const filled: BusinessSettings = {
  ...defaultBusinessSettings(),
  licenceNo: 'TEST-LIC-1',
  bookingPause: { isPaused: true, message: { en: 'Back soon', ar: '' } },
};
const read = async () => {
  const { body } = await admin.get('/admin/site');
  siteDocumentSchema.parse(body);
  return body as SiteDocument;
};
const save = (body: object, browser = admin) => browser.send('PUT', '/admin/site', body);
const saveBusiness = async (business = filled) =>
  save({ ...(await read()), business, updatedAt: (await read()).updatedAt });

describe('GET and PUT /admin/site', () => {
  it('starts with empty business settings, and keeps what is saved', async () => {
    expect((await read()).business).toEqual(defaultBusinessSettings());

    const saved = await saveBusiness();

    expect(saved.status).toBe(200);
    expect(siteDocumentSchema.parse(saved.body).business).toEqual(filled);
    expect((await read()).business).toEqual(filled);
  });

  it('never shows the business settings to the public', async () => {
    await saveBusiness();

    const shown = await new Client(t.base).get('/site/settings');

    expect(JSON.stringify(shown.body)).not.toContain('TEST-LIC-1');
    expect(shown.body.business).toBeUndefined();
  });

  it('keeps licence and pause when an earlier form saves without them', async () => {
    await saveBusiness();

    const stale = await save({ contact: { phone: '+971500000001' } });

    expect(stale.status).toBe(200);
    expect((await read()).business).toEqual(filled);
    expect((await read()).contact.phone).toBe('+971500000001');
  });

  it('keeps them when the whole stored data is replaced, as the legacy route does', async () => {
    await saveBusiness();

    await settings().updateOne({ key: 'site' }, { $set: { data: {} } });

    expect((await read()).business).toEqual(filled);
  });

  it('refuses business settings made on an older version, changing nothing', async () => {
    const opened = await read();
    await saveBusiness();

    const stale = await save({ ...opened, business: defaultBusinessSettings() });

    expect([stale.status, stale.body.code]).toEqual([409, 'VERSION_CONFLICT']);
    expect((await read()).business).toEqual(filled);
  });

  it('lets one of two saves made at once through', async () => {
    await saveBusiness();
    const opened = await read();

    const replies = await Promise.all(
      ['ONE', 'TWO'].map((licenceNo) => save({ ...opened, business: { ...filled, licenceNo } })),
    );

    expect(replies.map((reply) => reply.status).sort()).toEqual([200, 409]);
  });

  it('refuses business settings without a version or outside the contract', async () => {
    const { updatedAt, ...unversioned } = await read();

    const missing = await save({ ...unversioned, business: filled });
    const extra = await save({ updatedAt, business: { ...filled, secret: 'x' } });
    const badMail = await save({ contact: { email: 'not-an-email' } });

    expect([missing.status, extra.status, badMail.status]).toEqual([400, 400, 400]);
    expect((await read()).business).toEqual(defaultBusinessSettings());
  });

  it('records the business settings before and after', async () => {
    await saveBusiness();

    const entry = await model<AuditLog>(AuditLog.name)
      .findOne({ action: 'site.update' })
      .sort({ createdAt: -1, _id: -1 })
      .lean();

    expect(entry?.meta).toEqual({ before: defaultBusinessSettings(), after: filled });
  });

  it('needs settings.write', async () => {
    for (const staffRole of STAFF_ROLES.filter((role) => !can(role, 'settings.write'))) {
      const browser = await staff(staffRole);
      expect((await browser.get('/admin/site')).status).toBe(403);
      expect((await save({}, browser)).status).toBe(403);
    }
    expect((await save({}, new Client(t.base))).status).toBe(401);
  });
});

async function staff(staffRole: StaffRole) {
  const user = await model<User>(User.name).create({
    email: `${staffRole}-settings@example.test`,
    name: `Test ${staffRole}`,
    passwordHash: 'unused',
    role: 'admin',
    staffRole,
  });
  const browser = new Client(t.base);
  const claims = { sub: user.id, role: 'admin', email: user.email };
  const secret = process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret-change-me';
  browser.cookies.set('sa_access', t.app.get(JwtService).sign(claims, { secret }));
  return browser;
}
