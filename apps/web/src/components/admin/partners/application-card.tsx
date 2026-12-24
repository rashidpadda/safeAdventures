import {
  PARTNER_DECISIONS,
  type PartnerApplication,
  type PartnerDecision,
} from '@safeadventures/shared';
import { formatMoment } from '@/components/admin/ui/format-date';
import { StatusPill } from '@/components/admin/ui/status-pill';
import { Button } from '@/components/ui/button';
import { partnerStrings as words } from './strings';

const TONES = {
  pending: 'warning',
  info_requested: 'info',
  approved: 'success',
  rejected: 'neutral',
} as const;

export const cardIdOf = (id: string) => `application-${id}`;

export function ApplicationCard({
  application,
  mayDecide,
  onDecide,
}: {
  application: PartnerApplication;
  mayDecide: boolean;
  onDecide: (application: PartnerApplication, decision: PartnerDecision) => void;
}) {
  const { companyName: name, status, decidedAt, decidedByName, note } = application;
  const isOpen = status === 'pending' || status === 'info_requested';
  return (
    <li
      id={cardIdOf(application.id)}
      tabIndex={-1}
      className="space-y-2 rounded-2xl border border-line bg-surface p-4 text-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 text-base font-extrabold [overflow-wrap:anywhere]">{name}</h3>
        <StatusPill tone={TONES[status]} label={words.statuses[status]} />
      </div>
      <p className="text-ink-muted [overflow-wrap:anywhere]">
        {words.licence(application.licenceNo)} · {application.email} · {application.phone}
      </p>
      <p className="whitespace-pre-line [overflow-wrap:anywhere]">{application.message}</p>
      <p className="text-xs text-ink-muted">
        {words.applied(formatMoment(application.appliedAt))}
        {decidedAt && decidedByName
          ? ` · ${words.decided(formatMoment(decidedAt), decidedByName)}`
          : null}
      </p>
      {note ? (
        <p className="rounded-xl bg-ivory p-2 [overflow-wrap:anywhere]">
          <span className="font-semibold">{words.note}: </span>
          {note}
        </p>
      ) : null}
      {mayDecide && isOpen ? (
        <div className="flex flex-wrap gap-2">
          {PARTNER_DECISIONS.map((decision) => (
            <Button
              key={decision}
              variant={decision === 'approve' ? 'dark' : 'outline'}
              size="sm"
              aria-label={words.buttonsFor[decision](name)}
              onClick={() => onDecide(application, decision)}
            >
              {words.buttons[decision]}
            </Button>
          ))}
        </div>
      ) : null}
    </li>
  );
}
