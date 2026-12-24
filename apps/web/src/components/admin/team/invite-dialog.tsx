'use client';

import { inviteRequestSchema, type StaffRole } from '@safeadventures/shared';
import { useState, type FormEvent } from 'react';
import { ActionError } from '@/components/admin/ui/action-error';
import { Dialog } from '@/components/admin/ui/dialog';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { useRefusedFocus } from '@/components/admin/ui/use-refused-focus';
import { Button } from '@/components/ui/button';
import { Field, TextInput } from '@/components/ui/field';
import { RoleField } from './role-field';
import { teamStrings as words } from './strings';
import { teamClient } from './team-client';

const BOXES = ['name', 'email'] as const;

export function InviteDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState<{ name: string; email: string; staffRole: StaffRole }>({
    name: '',
    email: '',
    staffRole: 'reservations',
  });
  const [wrong, setWrong] = useState<readonly string[]>([]);
  const [refusal, setRefusal] = useState<string | null>(null);
  const { isBusy, error, run } = useClientAction();
  const { container, refuse } = useRefusedFocus<HTMLFormElement>();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = inviteRequestSchema.safeParse(form);
    setWrong(parsed.success ? [] : parsed.error.issues.map((issue) => String(issue.path[0])));
    if (!parsed.success) return refuse();
    setRefusal(null);
    const result = await run(async () => (await teamClient()).invite(parsed.data));
    if (result?.ok) onSaved();
    else if (result?.error === 'refused' && result.reason) {
      setRefusal(words.refusals[result.reason]);
    }
  }

  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={words.invite}
      description={words.inviteBody}
      isLocked={isBusy}
      footer={
        <>
          <Button variant="outline" disabled={isBusy} onClick={onClose}>
            {words.cancel}
          </Button>
          <Button type="submit" form="team-invite" variant="dark" disabled={isBusy}>
            {words.send}
          </Button>
        </>
      }
    >
      <form
        ref={container}
        id="team-invite"
        noValidate
        className="space-y-4"
        onSubmit={(event) => void submit(event)}
      >
        {BOXES.map((key) => (
          <Field
            key={key}
            id={`team-${key}`}
            label={words.fields[key]}
            error={wrong.includes(key) ? words.errors[key] : undefined}
          >
            {(field) => (
              <TextInput
                {...field}
                type={key === 'email' ? 'email' : 'text'}
                maxLength={key === 'email' ? 120 : 80}
                value={form[key]}
                onChange={(event) => setForm({ ...form, [key]: event.target.value })}
              />
            )}
          </Field>
        ))}
        <RoleField
          value={form.staffRole}
          onChange={(staffRole) => setForm({ ...form, staffRole })}
        />
      </form>
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          <ActionError error={error} message={refusal ?? undefined} />
        </p>
      ) : null}
    </Dialog>
  );
}
