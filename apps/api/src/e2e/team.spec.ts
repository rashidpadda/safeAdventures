/** B44: the staff team's rules. The controller comes with the cut-over (B45). */
import { getModelToken } from '@nestjs/mongoose';
import { teamListSchema, teamMemberSchema } from '@safeadventures/shared';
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

    const member = teamMemberSchema.parse(await invite('new@example.test'));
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
