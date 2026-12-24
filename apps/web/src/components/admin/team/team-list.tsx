import { gulfDate, type TeamMember } from '@safeadventures/shared';
import { shellStrings } from '@/components/admin/shell/strings';
import { DataTable, type DataTableColumn } from '@/components/admin/ui/data-table';
import { formatDay } from '@/components/admin/ui/format-date';
import { StatusPill } from '@/components/admin/ui/status-pill';
import { Button } from '@/components/ui/button';
import { teamStrings as words } from './strings';

export interface MemberActions {
  selfId: string;
  onChangeRole: (member: TeamMember) => void;
  onToggle: (member: TeamMember) => void;
}

function Person({ member, selfId }: { member: TeamMember; selfId: string }) {
  return (
    <span className="[overflow-wrap:anywhere]">
      {member.name}
      {member.id === selfId ? <span className="ms-2 text-xs font-bold">{words.you}</span> : null}
      <span className="block text-xs font-medium text-ink-muted">{member.email}</span>
      {member.invitedAt ? (
        <span className="block text-xs font-medium text-ink-muted">
          {words.invitedOn(formatDay(gulfDate(new Date(member.invitedAt))))}
        </span>
      ) : null}
    </span>
  );
}

/** Switched off wins over a pending invitation. */
function Status({ member }: { member: TeamMember }) {
  if (!member.isActive) return <StatusPill tone="neutral" label={words.off} />;
  if (member.isInvitePending) return <StatusPill tone="info" label={words.inviteSent} />;
  return <StatusPill tone="success" label={words.active} />;
}

/** Nobody changes their own account, so their row has no buttons. */
function Buttons({ member, actions }: { member: TeamMember; actions: MemberActions }) {
  if (member.id === actions.selfId) return null;
  const { isActive, name } = member;
  return (
    <span className="flex flex-wrap gap-2">
      <Button
        variant="outline"
        size="sm"
        aria-label={words.changeRoleOf(name)}
        onClick={() => actions.onChangeRole(member)}
      >
        {words.changeRole}
      </Button>
      <Button
        variant="outline"
        size="sm"
        aria-label={isActive ? words.switchOffName(name) : words.switchOnName(name)}
        onClick={() => actions.onToggle(member)}
      >
        {isActive ? words.switchOff : words.switchOn}
      </Button>
    </span>
  );
}

function columnsOf(actions: MemberActions): DataTableColumn<TeamMember>[] {
  const { columns } = words;
  return [
    {
      id: 'person',
      header: columns.person,
      isRowHeader: true,
      cell: (member) => <Person member={member} selfId={actions.selfId} />,
    },
    { id: 'role', header: columns.role, cell: (member) => shellStrings.roles[member.staffRole] },
    { id: 'status', header: columns.status, cell: (member) => <Status member={member} /> },
    {
      id: 'actions',
      header: columns.actions,
      isHeaderHidden: true,
      cell: (member) => <Buttons member={member} actions={actions} />,
    },
  ];
}

/** A table where there is room for it; on a phone, one card for each person. */
export function TeamList({ team, actions }: { team: TeamMember[]; actions: MemberActions }) {
  return (
    <>
      <div className="hidden md:block">
        <DataTable
          label={words.table}
          columns={columnsOf(actions)}
          rows={team}
          getRowKey={(member) => member.id}
        />
      </div>
      <ul aria-label={words.table} className="space-y-3 md:hidden">
        {team.map((member) => (
          <li key={member.id} className="rounded-2xl border border-line bg-surface p-3.5 text-sm">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 font-bold">
                <Person member={member} selfId={actions.selfId} />
              </p>
              <Status member={member} />
            </div>
            <p className="my-2 font-medium">{shellStrings.roles[member.staffRole]}</p>
            <Buttons member={member} actions={actions} />
          </li>
        ))}
      </ul>
    </>
  );
}
