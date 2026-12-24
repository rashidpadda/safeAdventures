'use client';

import type { PartnerApplication, PartnerDecision } from '@safeadventures/shared';
import { useState } from 'react';
import { ActionError } from '@/components/admin/ui/action-error';
import { Dialog } from '@/components/admin/ui/dialog';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { Button } from '@/components/ui/button';
import { Field, TextArea } from '@/components/ui/field';
import { partnersClient } from './partners-client';
import { partnerStrings as words } from './strings';

/** Mounted while open. The decision is recorded; nothing is sent to the applicant. */
export function DecisionDialog({
  application,
  decision,
  onClose,
  onDecided,
}: {
  application: PartnerApplication;
  decision: PartnerDecision;
  onClose: () => void;
  onDecided: () => void;
}) {
  const [note, setNote] = useState('');
  const [refusal, setRefusal] = useState<string | null>(null);
  const { isBusy, error, run } = useClientAction();

  async function record() {
    setRefusal(null);
    const result = await run(async () =>
      (await partnersClient()).decide(application.id, decision, { note }),
    );
    if (result?.ok) onDecided();
    else if (result?.error === 'refused' && result.reason) {
      setRefusal(words.refusals[result.reason]);
    }
  }

  return (
    <Dialog
      isOpen
      // Esc, the cross and a click outside ask before dropping a note; Cancel says what it does.
      onOpenChange={(isOpen) => {
        if (!isOpen && (!note || window.confirm(words.discard))) onClose();
      }}
      title={words.titles[decision](application.companyName)}
      description={words.bodies[decision]}
      isLocked={isBusy}
      footer={
        <>
          <Button variant="outline" disabled={isBusy} onClick={onClose}>
            {words.cancel}
          </Button>
          <Button variant="dark" disabled={isBusy} onClick={() => void record()}>
            {words.confirm[decision]}
          </Button>
        </>
      }
    >
      <Field id="partner-note" label={words.note}>
        {(field) => (
          <TextArea
            {...field}
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        )}
      </Field>
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          <ActionError error={error} message={refusal ?? undefined} />
        </p>
      ) : null}
    </Dialog>
  );
}
