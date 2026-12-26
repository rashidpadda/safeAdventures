'use client';

import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useStaff } from '@/components/admin/shell/staff-context';
import { PageHeader } from '@/components/admin/ui/page-header';
import { SampleDataBanner } from '@/components/admin/ui/sample-data-banner';
import { StaleNotice } from '@/components/admin/ui/stale-notice';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { Button } from '@/components/ui/button';
import { isMockDataEnabled } from '@/lib/admin-api/registry';
import { InviteDialog } from './invite-dialog';
import { MemberDialog, type MemberChange } from './member-dialog';
import { RoleMatrix } from './role-matrix';
import { teamStrings as words } from './strings';
import { teamClient } from './team-client';
import { TeamList } from './team-list';

function Team() {
  const { id: selfId } = useStaff();
  const { state, isStale, reload, refresh } = useClientQuery('team', async () =>
    (await teamClient()).list(),
  );
  const [isInviting, setInviting] = useState(false);
  const [change, setChange] = useState<MemberChange | null>(null);
  const [unsentTo, setUnsentTo] = useState<string | null>(null);

  function saved() {
    setInviting(false);
    setChange(null);
    refresh();
  }

  if (state.status !== 'ready') {
    if (state.status === 'loading' || state.error === 'signedOut') {
      return <StatePanel kind="loading" />;
    }
    if (state.error === 'forbidden') return <StatePanel kind="noPermission" />;
    return <StatePanel kind="error" onRetry={reload} />;
  }
  return (
    <>
      {isStale ? <StaleNotice onRefresh={refresh} /> : null}
      {unsentTo ? (
        <p
          role="alert"
          className="rounded-xl bg-status-warning-bg px-4 py-3 text-sm font-semibold text-status-warning-text"
        >
          {words.mailFailed(unsentTo)}
        </p>
      ) : null}
      <Button size="sm" onClick={() => setInviting(true)}>
        <Plus className="h-4 w-4" aria-hidden />
        {words.invite}
      </Button>
      {state.data.length === 0 ? (
        <StatePanel kind="empty" title={words.noTeam} />
      ) : (
        <TeamList
          team={state.data}
          actions={{
            selfId,
            onChangeRole: (member) => setChange({ kind: 'role', member }),
            onToggle: (member) => setChange({ kind: member.isActive ? 'off' : 'on', member }),
          }}
        />
      )}
      {isInviting ? (
        <InviteDialog
          onClose={() => setInviting(false)}
          onSaved={(name) => {
            setUnsentTo(name);
            saved();
          }}
        />
      ) : null}
      {change ? (
        <MemberDialog change={change} onClose={() => setChange(null)} onSaved={saved} />
      ) : null}
    </>
  );
}

/** Only `team.manage` may read the team, so nothing is asked for without it. */
export function TeamScreen() {
  const { permissions } = useStaff();
  return (
    <div className="space-y-6">
      {isMockDataEnabled ? <SampleDataBanner /> : null}
      <PageHeader eyebrow={words.eyebrow} title={words.title} description={words.description} />
      {permissions.includes('team.manage') ? (
        <>
          <Team />
          <RoleMatrix />
        </>
      ) : (
        <StatePanel kind="noPermission" />
      )}
    </div>
  );
}
