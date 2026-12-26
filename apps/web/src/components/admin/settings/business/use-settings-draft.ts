'use client';

import type { SiteDocument } from '@safeadventures/shared';
import { useState } from 'react';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import type { SettingsField, SettingsForm } from './settings-form';
import { formOf, planSettingsSave, type SettingsEdits, type SettingsErrors } from './settings-plan';
import { settingsClient } from './settings-client';

/** The unsaved boxes of the settings, over the document as last read or saved. */
export function useSettingsDraft(loaded: SiteDocument, onSaved: () => void) {
  const [saved, setSaved] = useState(loaded);
  // What each typed box held when it was first typed over.
  const [typed, setTyped] = useState<{ edits: SettingsEdits; froms: SettingsEdits }>({
    edits: {},
    froms: {},
  });
  const [errors, setErrors] = useState<SettingsErrors>({});
  const [conflicts, setConflicts] = useState<readonly SettingsField[]>([]);
  const [isAsking, setAsking] = useState(false);
  // Counts saves stopped by a wrong box, so the screen can move to it.
  const [refusals, setRefusals] = useState(0);
  // Someone else saved between the read and the write of the last save.
  const [isStale, setStale] = useState(false);
  const { isBusy, error, run, reset } = useClientAction();
  const base = formOf(saved);

  function edit<Field extends SettingsField>(field: Field, value: SettingsForm[Field]) {
    setTyped(({ edits, froms }) => {
      const next = { ...edits, [field]: value };
      if (value === base[field]) delete next[field];
      const from = field in edits ? froms[field] : base[field];
      return { edits: next, froms: { ...froms, [field]: from } };
    });
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function drop(fields: readonly SettingsField[]) {
    setTyped(({ edits, froms }) => ({
      edits: Object.fromEntries(
        Object.entries(edits).filter(([key]) => !fields.includes(key as SettingsField)),
      ),
      froms,
    }));
  }

  function discard() {
    setTyped({ edits: {}, froms: {} });
    setErrors({});
    setConflicts([]);
    setStale(false);
    reset();
  }

  async function send() {
    setAsking(false);
    setConflicts([]);
    setStale(false);
    const result = await run(async () => {
      const client = await settingsClient();
      const read = await client.get();
      if (!read.ok) return read;
      const plan = planSettingsSave(typed.edits, typed.froms, read.data);
      setErrors(plan.errors);
      if (Object.keys(plan.errors).length > 0) setRefusals((count) => count + 1);
      setConflicts(plan.conflicts);
      const answer = plan.document ? await client.save(plan.document) : read;
      if (!answer.ok || Object.keys(plan.errors).length > 0) return answer;
      setSaved(answer.data);
      drop(plan.sent);
      onSaved();
      return answer;
    });
    setStale(result?.ok === false && result.error === 'refused');
  }

  const changed = Object.keys(typed.edits) as SettingsField[];
  return {
    values: { ...base, ...typed.edits },
    saved: base,
    changed,
    errors,
    /** The wrong boxes, in the order of the screen. */
    invalid: (['whatsapp', 'email'] as const).filter((field) => errors[field]),
    refusals,
    conflicts: conflicts.filter((field) => changed.includes(field)),
    error,
    isStale,
    isBusy,
    isAsking,
    edit,
    discard,
    discardConflicts: () => {
      drop(conflicts);
      setConflicts([]);
    },
    /** Pausing stops every online booking, so it is asked about before it is sent. */
    save: () => (typed.edits.isPaused ? setAsking(true) : void send()),
    confirmPause: () => void send(),
    cancelPause: () => setAsking(false),
  };
}

export type SettingsDraft = ReturnType<typeof useSettingsDraft>;
