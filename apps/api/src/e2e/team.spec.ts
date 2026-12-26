/** B44: the staff team's rules. The controller comes with the cut-over (B45). */
import { getModelToken } from '@nestjs/mongoose';
import { invitedMemberSchema, teamListSchema, teamMemberSchema } from '@safeadventures/shared';
import type { Model } from 'mongoose';
import type { StaffMember } from '../admin/platform/staff.guard';
import type { TeamService } from '../admin/team/team.service';
import { AuditLog, User } from '../schemas';
import { ADMIN, Client, TestApp, startApp } from './harness';

jest.setTimeout(120_000);

let t: TestApp;
let users: Model<User>;
let team: TeamService;
let owner: StaffMember;

beforeAll(async () => {
  t = await startApp({}, [async () => (await import('../admin/team/team.module')).TeamModule]);
  users = t.app.get(getModelToken(User.name));
  const { TeamService } = await import('../admin/team/team.service');
  team = t.app.get(TeamService);
  const seeded = await users.findOne({ email: ADMIN.email }).lean();
  owner = { id: String(seeded!._id), staffRole: 'owner' } as StaffMember;
});

afterAll(async () => {
  await t?.close();
});

const invite = (email: string, staffRole: 'owner' | 'finance' = 'finance') =>
  team.invite({ email, name: 'Test Member', staffRole }, owner);

/** The token in the link of the last mail. */
const mailedToken = () => new URL(t.mail.sent.at(-1)!.lines[0]!).searchParams.get('token')!;

describe('the team list', () => {
  it('holds staff only, never a password or a token', async () => {
    await new Client(t.base).post('/auth/register', {
      name: 'Test Guest',
      email: 'guest@example.test',
      password: 'Sturdy!Pass2027',
    });

    const list = teamListSchema.parse(await team.list());

    expect(list.map((member) => member.email)).toEqual([ADMIN.email]);
    expect(list[0]).toMatchObject({ staffRole: 'owner', isInvitePending: false });
  });
});

describe('inviting', () => {
  it('adds a pending member who sets a password from a link valid 72 hours', async () => {
    const before = Date.now();

    const member = invitedMemberSchema.parse(await invite('new@example.test'));
    const stored = await users.findById(member.id).lean();
    const browser = new Client(t.base);
    const early = await browser.post('/auth/login', {
      email: 'new@example.test',
      password: 'invited',
    });
    const set = await browser.post('/auth/reset', {
      token: mailedToken(),
      password: 'Sturdy!Pass2027',
    });
    const signedIn = await browser.post('/auth/login', {
      email: 'new@example.test',
      password: 'Sturdy!Pass2027',
    });

    expect(member).toMatchObject({ isInvitePending: true, isActive: true, staffRole: 'finance' });
    const hours = (stored!.resetTokenExpiresAt!.getTime() - before) / 3_600_000;
    expect(hours).toBeGreaterThan(71.9);
    expect(hours).toBeLessThan(72.1);
    expect([early.status, set.status, signedIn.status]).toEqual([401, 201, 201]);
    const listed = (await team.list()).find((row) => row.id === member.id);
    expect(listed?.isInvitePending).toBe(false);
  });

  it('records it, without the token', async () => {
    const member = await invite('audited@example.test');

    const entry = await t.app
      .get<Model<AuditLog>>(getModelToken(AuditLog.name))
      .findOne({ action: 'team.invite', entityId: member.id })
      .lean();

    expect(entry).toMatchObject({ actorId: owner.id, meta: { staffRole: 'finance' } });
    expect(JSON.stringify(entry)).not.toContain(mailedToken());
  });

  it('keeps the member and says so when the mail could not be sent', async () => {
    t.mail.isDelivering = false;
    const unsent = await invite('unsent@example.test');
    t.mail.isDelivering = true;
    const sent = await invite('sent@example.test');

    expect([unsent.isMailSent, sent.isMailSent]).toEqual([false, true]);
    expect(await users.countDocuments({ email: 'unsent@example.test' })).toBe(1);
  });

  it('refuses an email already in use, by one account or two requests at once', async () => {
    await expect(invite('guest@example.test')).rejects.toMatchObject({ code: 'EMAIL_TAKEN' });

    const twice = await Promise.allSettled([
      invite('twice@example.test'),
      invite('twice@example.test'),
    ]);

    expect(twice.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(await users.countDocuments({ email: 'twice@example.test' })).toBe(1);
  });
});

const PASSWORD = 'Sturdy!Pass2027';

/** A member who accepted the invitation and is signed in. */
async function joined(email: string, staffRole: 'owner' | 'finance') {
  const member = await invite(email, staffRole);
  const browser = new Client(t.base);
  await browser.post('/auth/reset', { token: mailedToken(), password: PASSWORD });
  expect((await browser.post('/auth/login', { email, password: PASSWORD })).status).toBe(201);
  const actor = { id: member.id, staffRole } as StaffMember;
  return { ...member, browser, actor };
}

describe('changing a member', () => {
  beforeEach(async () => {
    await users.deleteMany({ email: { $ne: ADMIN.email }, role: 'admin' });
  });

  it('refuses a change of one’s own role or access', async () => {
    await expect(team.update(owner.id, { staffRole: 'finance' }, owner)).rejects.toMatchObject({
      code: 'OWN_ACCOUNT',
    });
    await expect(team.update(owner.id, { isActive: false }, owner)).rejects.toMatchObject({
      code: 'OWN_ACCOUNT',
    });
  });

  it('finds no member in a customer or an unknown id', async () => {
    const guest = await users.findOne({ role: 'customer' }).lean();

    for (const id of [String(guest!._id), '000000000000000000000000', 'nonsense']) {
      await expect(team.update(id, { isActive: false }, owner)).rejects.toMatchObject({
        code: 'NOT_FOUND',
      });
    }
  });

  it('keeps one owner when two demote each other at once', async () => {
    const second = await joined('second@example.test', 'owner');

    const results = await Promise.allSettled([
      team.update(second.id, { staffRole: 'finance' }, owner),
      team.update(owner.id, { staffRole: 'finance' }, second.actor),
    ]);

    const refused = results.filter((result) => result.status === 'rejected');
    expect(refused).toHaveLength(1);
    expect(refused[0]).toMatchObject({ reason: { code: 'LAST_OWNER' } });
    const owners = (await team.list()).filter((row) => row.staffRole === 'owner' && row.isActive);
    expect(owners).toHaveLength(1);
    await users.updateOne({ email: ADMIN.email }, { $unset: { staffRole: 1 } });
  });

  it('shuts a switched-off member out at once, and for good on the old session', async () => {
    const member = await joined('leaver@example.test', 'finance');
    expect((await member.browser.get('/admin/me')).status).toBe(200);

    const off = await team.update(member.id, { isActive: false }, owner);
    const refusedNow = await member.browser.get('/admin/me');
    await team.update(member.id, { isActive: true }, owner);
    const refreshed = await member.browser.post('/auth/refresh');

    expect(off.isActive).toBe(false);
    expect(refusedNow.status).toBe(401);
    expect(refreshed.status).toBe(401);
  });

  it('ends the invitation link of a member switched off before accepting', async () => {
    const member = await invite('withdrawn@example.test');
    const token = mailedToken();

    await team.update(member.id, { isActive: false }, owner);
    const used = await new Client(t.base).post('/auth/reset', { token, password: PASSWORD });

    expect(used.status).toBe(400);
  });

  it('records what changed, from what', async () => {
    const member = await invite('moved@example.test');

    await team.update(member.id, { staffRole: 'owner' }, owner);

    const entry = await t.app
      .get<Model<AuditLog>>(getModelToken(AuditLog.name))
      .findOne({ action: 'team.update', entityId: member.id })
      .lean();
    expect(entry?.meta).toEqual({
      before: { staffRole: 'finance' },
      after: { staffRole: 'owner' },
    });
  });

  it('does not count an owner who never accepted: the real one cannot leave', async () => {
    await invite('pending-owner@example.test', 'owner');
    const browser = new Client(t.base);
    await browser.post('/auth/login', ADMIN);

    const reply = await browser.delete('/me');

    expect([reply.status, reply.body.code]).toEqual([409, 'LAST_OWNER']);
  });
});

describe('the team routes', () => {
  const invitation = { email: 'Over.HTTP@example.test', name: 'Test Member', staffRole: 'finance' };
  const signedInOwner = async () => {
    const browser = new Client(t.base);
    await browser.post('/auth/login', ADMIN);
    return browser;
  };

  beforeAll(async () => {
    await users.deleteMany({ email: { $ne: ADMIN.email }, role: 'admin' });
  });

  it('list, invite and change, each answering with the contract', async () => {
    const browser = await signedInOwner();

    const invited = await browser.post('/admin/team/invite', invitation);
    const changed = await browser.patch(`/admin/team/${invited.body.id}`, { isActive: false });
    const listed = await browser.get('/admin/team');

    expect([invited.status, changed.status, listed.status]).toEqual([201, 200, 200]);
    expect(invitedMemberSchema.parse(invited.body).email).toBe('over.http@example.test');
    expect(teamMemberSchema.parse(changed.body).isActive).toBe(false);
    expect(teamListSchema.parse(listed.body)).toHaveLength(2);
  });

  it('refuses what the contract does, changing nothing', async () => {
    const browser = await signedInOwner();
    const before = await users.countDocuments();

    const bad = await browser.post('/admin/team/invite', { ...invitation, staffRole: 'king' });
    const extra = await browser.patch(`/admin/team/${owner.id}`, { passwordHash: 'x' });
    const own = await browser.patch(`/admin/team/${owner.id}`, { isActive: false });

    expect([bad.status, extra.status]).toEqual([400, 400]);
    expect([own.status, own.body.code]).toEqual([409, 'OWN_ACCOUNT']);
    expect(await users.countDocuments()).toBe(before);
  });

  it('are closed to every role but the owner, and to guests', async () => {
    const member = await joined('money@example.test', 'finance');
    const before = await users.countDocuments();

    for (const [browser, status] of [
      [member.browser, 403],
      [new Client(t.base), 401],
    ] as const) {
      expect((await browser.get('/admin/team')).status).toBe(status);
      expect((await browser.post('/admin/team/invite', invitation)).status).toBe(status);
      expect((await browser.patch(`/admin/team/${owner.id}`, { isActive: false })).status).toBe(
        status,
      );
    }
    expect(await users.countDocuments()).toBe(before);
  });
});
