/** B61: partner applications. A decision is recorded only: nothing is sent to the applicant. */
import { getModelToken } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import {
  partnerApplicationListSchema,
  partnerApplicationSchema,
  type StaffRole,
} from '@safeadventures/shared';
import type { Model } from 'mongoose';
import { AuditLog, PartnerApplication, User } from '../schemas';
import { ADMIN, Client, TestApp, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let admin: Client;
const model = <Row>(name: string) => t.app.get<Model<Row>>(getModelToken(name));
const applications = () => model<PartnerApplication>(PartnerApplication.name);

beforeAll(async () => {
  t = await startApp({}, [
    async () => (await import('../admin/partners/partners.module')).PartnersModule,
  ]);
  admin = new Client(t.base);
  await admin.post('/auth/login', ADMIN);
});

afterAll(async () => {
  await t?.close();
});

let number = 0;
async function application() {
  number += 1;
  const made = await applications().create({
    companyName: `Test Travel ${number}`,
    licenceNo: `TEST-${number}`,
    email: `partner${number}@example.test`,
    phone: '+000000000001',
    message: 'We would like to sell your safaris.',
  });
  return String(made._id);
}
const decide = (id: string, decision: string, body: object = {}, browser = admin) =>
  browser.post(`/admin/partners/applications/${id}/${decision}`, body);

async function staff(staffRole: StaffRole) {
  const user = await model<User>(User.name).create({
    email: `${staffRole}-partners@example.test`,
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

describe('partner applications', () => {
  it('are listed newest first', async () => {
    const first = await application();
    const second = await application();

    const reply = await admin.get('/admin/partners/applications');

    const list = partnerApplicationListSchema.parse(reply.body);
    expect(list.slice(0, 2).map((row) => row.id)).toEqual([second, first]);
    expect(list[0]).toMatchObject({ status: 'pending' });
    expect(list[0]!.decidedAt).toBeUndefined();
  });

  it('record who decided, when and why, and send no mail', async () => {
    const id = await application();
    const sent = t.mail.sent.length;

    const reply = await decide(id, 'approve', { note: 'Known agency' });

    expect(reply.status).toBe(201);
    expect(partnerApplicationSchema.parse(reply.body)).toMatchObject({
      status: 'approved',
      note: 'Known agency',
      decidedByName: expect.any(String),
      decidedAt: expect.any(String),
    });
    expect(t.mail.sent).toHaveLength(sent);
    const audit = await model<AuditLog>(AuditLog.name).findOne({ entityId: id }).lean();
    expect(audit).toMatchObject({ action: 'partner.approve', entityType: 'partner' });
  });

  it('are final once approved or rejected; the same answer again changes nothing', async () => {
    const id = await application();
    const approved = await decide(id, 'approve');

    const again = await decide(id, 'approve', { note: 'Changed my mind' });
    const reversed = await decide(id, 'reject');

    expect(again.body).toEqual(approved.body);
    expect([reversed.status, reversed.body.code]).toEqual([409, 'ALREADY_DECIDED']);
    expect(await model<AuditLog>(AuditLog.name).countDocuments({ entityId: id })).toBe(1);
  });

  it('may still be approved or rejected after more was asked for', async () => {
    const id = await application();

    const asked = await decide(id, 'ask', { note: 'Send the licence' });
    const rejected = await decide(id, 'reject');

    expect(asked.body.status).toBe('info_requested');
    expect(rejected.body.status).toBe('rejected');
  });

  it('take one of two opposite decisions made at once', async () => {
    const id = await application();

    const replies = await Promise.all([decide(id, 'approve'), decide(id, 'reject')]);

    expect(replies.map((reply) => reply.status).sort()).toEqual([201, 409]);
  });

  it('need partners.manage to decide, and an application and decision that exist', async () => {
    const id = await application();
    const reservations = await staff('reservations');

    expect((await reservations.get('/admin/partners/applications')).status).toBe(200);
    expect((await decide(id, 'approve', {}, reservations)).status).toBe(403);
    expect((await decide('000000000000000000000000', 'approve')).status).toBe(404);
    expect((await decide('nonsense', 'approve')).status).toBe(404);
    expect((await decide(id, 'delete')).status).toBe(404);
    expect((await decide(id, 'approve', { note: 'x'.repeat(501) })).status).toBe(400);
  });
});
