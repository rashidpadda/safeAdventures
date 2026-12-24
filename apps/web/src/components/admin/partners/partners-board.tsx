'use client';

import type { PartnerApplication, PartnerDecision } from '@safeadventures/shared';
import { useEffect, useState } from 'react';
import { useStaff } from '@/components/admin/shell/staff-context';
import { StaleNotice } from '@/components/admin/ui/stale-notice';
import { StatePanel } from '@/components/admin/ui/state-panel';
import { useClientQuery } from '@/components/admin/ui/use-client-query';
import { ApplicationCard, cardIdOf } from './application-card';
import { DecisionDialog } from './decision-dialog';
import { partnersClient } from './partners-client';
import { partnerStrings as words } from './strings';

interface Asked {
  application: PartnerApplication;
  decision: PartnerDecision;
}

export function PartnersBoard() {
  const mayDecide = useStaff().permissions.includes('partners.manage');
  const { state, isStale, reload, refresh } = useClientQuery('partners', async () =>
    (await partnersClient()).applications(),
  );
  const [asked, setAsked] = useState<Asked | null>(null);
  // A decision can remove the buttons, so the keyboard moves to the card that was decided.
  const [decidedId, setDecidedId] = useState<string | null>(null);
  useEffect(() => {
    if (decidedId === null) return;
    const timer = setTimeout(() => document.getElementById(cardIdOf(decidedId))?.focus());
    return () => clearTimeout(timer);
  }, [decidedId, state]);

  if (state.status !== 'ready') {
    if (state.status === 'loading' || state.error === 'signedOut') {
      return <StatePanel kind="loading" />;
    }
    if (state.error === 'forbidden') return <StatePanel kind="noPermission" />;
    return <StatePanel kind="error" onRetry={reload} />;
  }
  const waiting = state.data.filter(
    ({ status }) => status === 'pending' || status === 'info_requested',
  ).length;
  return (
    <>
      {isStale ? <StaleNotice onRefresh={refresh} /> : null}
      <h2 className="text-lg font-extrabold">{words.heading(waiting)}</h2>
      {state.data.length === 0 ? (
        <StatePanel kind="empty" title={words.none} />
      ) : (
        <ul aria-label={words.list} className="space-y-3">
          {state.data.map((application) => (
            <ApplicationCard
              key={application.id}
              application={application}
              mayDecide={mayDecide}
              onDecide={(chosen, decision) => {
                setDecidedId(null);
                setAsked({ application: chosen, decision });
              }}
            />
          ))}
        </ul>
      )}
      {asked ? (
        <DecisionDialog
          {...asked}
          onClose={() => setAsked(null)}
          onDecided={() => {
            setDecidedId(asked.application.id);
            setAsked(null);
            refresh();
          }}
        />
      ) : null}
    </>
  );
}
