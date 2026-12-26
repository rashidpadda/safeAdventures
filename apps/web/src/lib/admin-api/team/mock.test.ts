import assert from 'node:assert/strict';
import { test } from 'node:test';
import { teamListSchema } from '@safeadventures/shared';
import { createMockTeamClient } from './mock.ts';

const client = () => createMockTeamClient({ delayMs: 0, scenario: () => 'normal' });
const invite = { name: 'Test Staff 09', email: 'staff09@example.test', staffRole: 'finance' };

async function members(api: ReturnType<typeof client>) {
  const list = await api.list();
  assert.ok(list.ok);
  return teamListSchema.parse(list.data);
}

test('the sample team has one signed-in owner, using made-up addresses only', async () => {
  const team = await members(client());
  assert.equal(team[0]?.id, '64b000000000000000000001');
  assert.equal(team.filter((member) => member.staffRole === 'owner').length, 1);
  assert.ok(team.every((member) => member.email.endsWith('@example.test')));
});

test('an invitation adds an active member with the day they were invited', async () => {
  const api = client();
  const result = await api.invite({ ...invite, email: ' Staff09@Example.test ' } as never);
  assert.ok(result.ok);
  assert.equal(result.data.email, invite.email);
  assert.ok(result.data.invitedAt);
  assert.equal(result.data.isInvitePending, true);
  assert.ok((await members(api)).some((member) => member.id === result.data.id));
});

test('an address already on the team is refused', async () => {
  const api = client();
  await api.invite(invite as never);
  assert.deepEqual(await api.invite(invite as never), {
    ok: false,
    error: 'refused',
    reason: 'email_taken',
  });
});

test('nobody changes their own role or switches themselves off', async () => {
  for (const change of [{ staffRole: 'admin' as const }, { isActive: false }]) {
    assert.deepEqual(await client().update('64b000000000000000000001', change), {
      ok: false,
      error: 'refused',
      reason: 'own_account',
    });
  }
});

test('the last active owner stays one', async () => {
  const api = createMockTeamClient({ delayMs: 0, scenario: () => 'normal', selfId: 'nobody' });
  const [owner] = await members(api);
  assert.deepEqual(await api.update(owner?.id ?? '', { staffRole: 'admin' }), {
    ok: false,
    error: 'refused',
    reason: 'last_owner',
  });
});

test('a role changes and a member is switched off', async () => {
  const api = client();
  const [, second] = await members(api);
  const changed = await api.update(second?.id ?? '', { staffRole: 'finance', isActive: false });
  assert.ok(changed.ok);
  assert.equal(changed.data.isActive, false);
  assert.deepEqual(await api.update('f'.repeat(24), { isActive: false }), {
    ok: false,
    error: 'notFound',
  });
});

test('an invitation says whether its mail went out', async () => {
  const result = await client().invite({
    email: 'mail@example.test',
    name: 'Test Member',
    staffRole: 'finance',
  });
  assert.equal(result.ok && result.data.isMailSent, true);
});
