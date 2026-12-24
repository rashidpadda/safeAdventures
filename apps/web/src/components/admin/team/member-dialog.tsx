'use client';

import type { TeamMember } from '@safeadventures/shared';
import { useState } from 'react';
import { ActionError } from '@/components/admin/ui/action-error';
import { Dialog } from '@/components/admin/ui/dialog';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { Button } from '@/components/ui/button';
import type { UpdateMemberInput } from '@/lib/admin-api/team/client';
import { RoleField } from './role-field';
import { teamStrings as words } from './strings';
import { teamClient } from './team-client';

export interface MemberChange {
  kind: 'role' | 'off' | 'on';
  member: TeamMember;
}

/** Mounted while open: changing a role, or switching someone off. Switching on asks here too. */
export function MemberDialog({
  change: { kind, member },
  onClose,
  onSaved,
}: {
  change: MemberChange;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [role, setRole] = useState(member.staffRole);
  const { isBusy, error, run } = useClientAction();
  const [refusal, setRefusal] = useState<string | null>(null);
  const title = {
    role: words.roleTitle(member.name),
    off: words.offTitle(member.name),
    on: words.switchOnName(member.name),
  }[kind];
  const confirm = { role: words.saveRole, off: words.switchOff, on: words.switchOn }[kind];

  async function save() {
    const request: UpdateMemberInput =
      kind === 'role' ? { staffRole: role } : { isActive: kind === 'on' };
    setRefusal(null);
    const result = await run(async () => (await teamClient()).update(member.id, request));
    if (result?.ok) onSaved();
    else if (result?.error === 'refused' && result.reason) {
      setRefusal(words.refusals[result.reason]);
    }
  }

  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={title}
      description={{ role: words.roleBody, off: words.offBody, on: words.onBody }[kind]}
      isLocked={isBusy}
      footer={
        <>
          <Button variant="outline" disabled={isBusy} onClick={onClose}>
            {kind === 'off' ? words.keepOn : words.cancel}
          </Button>
          <Button variant="dark" disabled={isBusy} onClick={() => void save()}>
            {confirm}
          </Button>
        </>
      }
    >
      {kind === 'role' ? <RoleField value={role} onChange={setRole} /> : null}
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          <ActionError error={error} message={refusal ?? undefined} />
        </p>
      ) : null}
    </Dialog>
  );
}
